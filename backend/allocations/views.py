import csv
from io import BytesIO
from django.db.models import Avg, Sum
from django.http import HttpResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsAdminRole
from orders.models import Order
from orders.serializers import OrderSerializer
from vehicles.models import Vehicle
from vehicles.serializers import VehicleSerializer
from .engine import (
    approve_allocation_cycle,
    compute_next_schedule_time,
    reject_allocation_cycle,
    run_ai_allocation,
)
from .models import Allocation, AllocationCycle
from .serializers import AllocationCycleListSerializer, AllocationCycleSerializer


class AllocationCycleViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return AllocationCycle.objects.select_related('triggered_by').prefetch_related(
            'allocations__vehicle',
            'allocations__primary_location',
            'allocations__items__order__delivery_location',
        )

    def get_serializer_class(self):
        if self.action == 'list' or self.action == 'history':
            return AllocationCycleListSerializer
        return AllocationCycleSerializer

    @action(detail=False, methods=['get'], url_path='planner-state')
    def planner_state(self, request):
        pending_orders = Order.objects.select_related('delivery_location', 'customer').filter(
            status__in=Order.ELIGIBLE_ALLOCATION_STATUSES,
            pending_packages__gt=0,
        ).order_by('required_delivery_date', '-created_at')

        available_vehicles = Vehicle.objects.select_related('current_location', 'driver').filter(
            status__in=[Vehicle.Status.AVAILABLE, Vehicle.Status.ALLOCATED],
            available_package_capacity__gt=0,
            available_weight_capacity__gt=0,
        ).order_by('vehicle_id')

        latest_preview = self.get_queryset().filter(
            status=AllocationCycle.Status.PENDING_APPROVAL
        ).first()
        latest_completed = self.get_queryset().filter(
            status__in=[AllocationCycle.Status.COMPLETED, AllocationCycle.Status.APPROVED]
        ).first()

        total_pending_packages = sum(o.pending_packages for o in pending_orders)
        urgent_packages = sum(
            o.pending_packages for o in pending_orders
            if o.urgency in (Order.Urgency.HIGH, Order.Urgency.CRITICAL)
        )

        return Response({
            'pending_orders_count': pending_orders.count(),
            'total_pending_packages': total_pending_packages,
            'urgent_packages': urgent_packages,
            'available_vehicles_count': available_vehicles.count(),
            'next_scheduled_at': compute_next_schedule_time(),
            'pending_orders': OrderSerializer(pending_orders[:100], many=True, context={'request': request}).data,
            'available_vehicles': VehicleSerializer(available_vehicles, many=True).data,
            'active_preview': AllocationCycleSerializer(latest_preview).data if latest_preview else None,
            'latest_cycle': AllocationCycleListSerializer(latest_completed).data if latest_completed else None,
        })

    @action(detail=False, methods=['post'])
    def run(self, request):
        try:
            cycle = run_ai_allocation(
                trigger_type=AllocationCycle.TriggerType.MANUAL,
                triggered_by=request.user,
                preview=False,
            )
        except Exception as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            AllocationCycleSerializer(self.get_queryset().get(pk=cycle.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=['post'])
    def preview(self, request):
        try:
            cycle = run_ai_allocation(
                trigger_type=AllocationCycle.TriggerType.PREVIEW,
                triggered_by=request.user,
                preview=True,
            )
        except Exception as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            AllocationCycleSerializer(self.get_queryset().get(pk=cycle.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        try:
            cycle = approve_allocation_cycle(pk, request.user)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(AllocationCycleSerializer(self.get_queryset().get(pk=cycle.pk)).data)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        reason = request.data.get('reason', '')
        try:
            cycle = reject_allocation_cycle(pk, request.user, reason=reason)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(AllocationCycleSerializer(self.get_queryset().get(pk=cycle.pk)).data)

    @action(detail=False, methods=['get'])
    def history(self, request):
        qs = self.get_queryset()[:50]
        return Response(AllocationCycleListSerializer(qs, many=True).data)

    @action(detail=False, methods=['get'])
    def statistics(self, request):
        cycles = AllocationCycle.objects.exclude(status=AllocationCycle.Status.FAILED)
        total_cycles = cycles.count()
        completed = cycles.filter(
            status__in=[AllocationCycle.Status.COMPLETED, AllocationCycle.Status.APPROVED]
        )
        agg = completed.aggregate(
            total_allocated=Sum('total_packages_allocated'),
            avg_vehicles=Avg('total_vehicles_used'),
        )
        avg_util = Allocation.objects.filter(
            status__in=[Allocation.Status.CONFIRMED, Allocation.Status.DISPATCHED]
        ).aggregate(
            avg_weight_util=Avg('utilization_weight_pct'),
            avg_pkg_util=Avg('utilization_package_pct'),
        )
        return Response({
            'total_cycles': total_cycles,
            'successful_cycles': completed.count(),
            'total_packages_allocated': agg['total_allocated'] or 0,
            'avg_vehicles_per_cycle': round(float(agg['avg_vehicles'] or 0), 2),
            'avg_weight_utilization_pct': round(float(avg_util['avg_weight_util'] or 0), 2),
            'avg_package_utilization_pct': round(float(avg_util['avg_pkg_util'] or 0), 2),
            'next_scheduled_at': compute_next_schedule_time(),
        })

    @action(detail=False, methods=['get'], url_path='export-report')
    def export_report(self, request):
        cycle_id = request.query_params.get('cycle_id')
        fmt = request.query_params.get('format', 'csv').lower()

        if cycle_id:
            cycle = self.get_queryset().filter(pk=cycle_id).first()
        else:
            cycle = self.get_queryset().first()

        if not cycle:
            return Response({'detail': 'No allocation cycle found to export.'}, status=status.HTTP_404_NOT_FOUND)

        if fmt == 'pdf':
            buffer = BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=landscape(letter), topMargin=24, bottomMargin=24)
            styles = getSampleStyleSheet()
            elements = [
                Paragraph(f'AI Vehicle Allocation Report — {cycle.cycle_id}', styles['Title']),
                Paragraph(
                    f'Trigger: {cycle.trigger_type} | Status: {cycle.status} | '
                    f'Allocated: {cycle.total_packages_allocated}/{cycle.total_packages_considered} pkgs | '
                    f'Vehicles: {cycle.total_vehicles_used}',
                    styles['Normal'],
                ),
                Spacer(1, 10),
            ]
            rows = [['Vehicle', 'Reg No', 'Route', 'Order ID', 'Customer', 'Location', 'Pkgs', 'Weight (kg)', 'Status']]
            for alloc in cycle.allocations.all():
                for item in alloc.items.all():
                    rows.append([
                        alloc.vehicle.vehicle_id,
                        alloc.vehicle.registration_number,
                        ', '.join(alloc.route_locations)[:20],
                        item.order.order_id,
                        item.order.customer_name[:18],
                        item.order.delivery_location.name,
                        str(item.allocated_packages),
                        str(item.allocated_weight),
                        item.status,
                    ])
            if len(rows) == 1:
                rows.append(['—', '—', '—', 'No assignments', '—', '—', '0', '0', cycle.status])
            table = Table(rows, repeatRows=1)
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e366b')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTSIZE', (0, 0), (-1, -1), 8),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
                ('PADDING', (0, 0), (-1, -1), 5),
            ]))
            elements.append(table)
            doc.build(elements)
            buffer.seek(0)
            resp = HttpResponse(buffer.getvalue(), content_type='application/pdf')
            resp['Content-Disposition'] = f'attachment; filename="allocation_{cycle.cycle_id}.pdf"'
            return resp

        resp = HttpResponse(content_type='text/csv')
        resp['Content-Disposition'] = f'attachment; filename="allocation_{cycle.cycle_id}.csv"'
        writer = csv.writer(resp)
        writer.writerow([
            'Cycle ID', 'Vehicle ID', 'Registration', 'Driver', 'Route',
            'Order ID', 'Customer', 'Location', 'Urgency',
            'Allocated Packages', 'Allocated Weight (kg)', 'Status',
        ])
        for alloc in cycle.allocations.all():
            for item in alloc.items.all():
                writer.writerow([
                    cycle.cycle_id, alloc.vehicle.vehicle_id, alloc.vehicle.registration_number,
                    alloc.vehicle.driver_name, ' -> '.join(alloc.route_locations),
                    item.order.order_id, item.order.customer_name, item.order.delivery_location.name,
                    item.order.urgency, item.allocated_packages, str(item.allocated_weight), item.status,
                ])
        return resp
