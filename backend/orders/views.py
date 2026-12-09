import csv
from io import BytesIO
from decimal import Decimal
from django.db import transaction
from django.http import HttpResponse
from django_filters.rest_framework import DjangoFilterBackend
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsAdminOrOrderOwner, IsAdminRole
from allocations.models import AllocationItem
from notifications.models import Notification
from notifications.services import create_notification
from .models import DeliveryHistory, Location, Order
from .serializers import DeliveryHistorySerializer, LocationSerializer, OrderSerializer


class LocationViewSet(viewsets.ModelViewSet):
    queryset = Location.objects.all()
    serializer_class = LocationSerializer
    pagination_class = None

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.query_params.get('active_only') == 'true':
            qs = qs.filter(is_active=True)
        return qs


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['delivery_location', 'urgency', 'status', 'customer']
    search_fields = ['order_id', 'customer_name', 'company_name', 'contact_number', 'delivery_location__name']
    ordering_fields = ['package_quantity', 'total_weight', 'required_delivery_date', 'created_at', 'allocation_percentage']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.action == 'update_status':
            return [IsAdminRole()]
        return [permissions.IsAuthenticated(), IsAdminOrOrderOwner()]

    def get_queryset(self):
        qs = Order.objects.select_related('customer__user', 'delivery_location').prefetch_related(
            'items', 'history__changed_by', 'allocation_items__allocation__vehicle'
        )
        user = self.request.user
        if user.role == 'ADMIN' or user.is_superuser:
            return qs
        return qs.filter(customer__user=user)

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        order = self.get_object()
        serializer = DeliveryHistorySerializer(order.history.all(), many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def cancel(self, request, pk=None):
        order = Order.objects.select_for_update().get(pk=self.get_object().pk)
        if order.status in (Order.Status.DISPATCHED, Order.Status.IN_TRANSIT, Order.Status.DELIVERED):
            return Response(
                {'detail': f'Cannot cancel an order that is already "{order.status}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.status == Order.Status.CANCELLED:
            return Response({'detail': 'Order is already cancelled.'}, status=status.HTTP_400_BAD_REQUEST)

        prev_status = order.status

        # Release confirmed or proposed allocations back to vehicles
        active_items = AllocationItem.objects.select_related('allocation__vehicle').filter(
            order=order,
            status__in=[AllocationItem.Status.PROPOSED, AllocationItem.Status.CONFIRMED],
        )
        for item in active_items:
            if item.status == AllocationItem.Status.CONFIRMED:
                alloc = item.allocation
                vehicle = alloc.vehicle
                vehicle.allocated_packages = max(0, vehicle.allocated_packages - item.allocated_packages)
                vehicle.allocated_weight = max(Decimal('0.00'), vehicle.allocated_weight - item.allocated_weight)
                vehicle.recalculate_capacity(save=True)

                alloc.total_assigned_packages = max(0, alloc.total_assigned_packages - item.allocated_packages)
                alloc.total_assigned_weight = max(Decimal('0.00'), alloc.total_assigned_weight - item.allocated_weight)
                alloc.save(update_fields=['total_assigned_packages', 'total_assigned_weight', 'updated_at'])
            item.status = AllocationItem.Status.CANCELLED
            item.save(update_fields=['status', 'updated_at'])

        order.allocated_packages = 0
        order.allocated_weight = Decimal('0.00')
        order.pending_packages = order.package_quantity
        order.allocation_percentage = Decimal('0.00')
        order.status = Order.Status.CANCELLED
        order.save()

        DeliveryHistory.objects.create(
            order=order,
            previous_status=prev_status,
            new_status=Order.Status.CANCELLED,
            changed_by=request.user,
            note=request.data.get('note', 'Order cancelled.'),
        )
        return Response(OrderSerializer(order, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='update-status')
    @transaction.atomic
    def update_status(self, request, pk=None):
        order = Order.objects.select_for_update().get(pk=self.get_object().pk)
        new_status = request.data.get('status')
        note = request.data.get('note', '')

        valid_statuses = [c[0] for c in Order.Status.choices]
        if new_status not in valid_statuses:
            return Response(
                {'detail': f'Invalid status. Must be one of: {", ".join(valid_statuses)}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        prev_status = order.status
        order.status = new_status
        order.save(update_fields=['status', 'updated_at'])

        # Sync allocation items & vehicle states when dispatching or completing delivery
        confirmed_items = AllocationItem.objects.select_related('allocation__vehicle').filter(
            order=order,
            status__in=[AllocationItem.Status.CONFIRMED, AllocationItem.Status.DISPATCHED],
        )
        notif_type = Notification.NotificationType.SYSTEM_ALERT
        if new_status == Order.Status.APPROVED_FOR_DISPATCH:
            notif_type = Notification.NotificationType.DISPATCH_APPROVED
        elif new_status in (Order.Status.DISPATCHED, Order.Status.IN_TRANSIT):
            notif_type = Notification.NotificationType.GOODS_DISPATCHED
            for item in confirmed_items:
                item.status = AllocationItem.Status.DISPATCHED
                item.save(update_fields=['status', 'updated_at'])
                item.allocation.status = 'DISPATCHED'
                item.allocation.save(update_fields=['status', 'updated_at'])
                veh = item.allocation.vehicle
                veh.status = 'In Transit'
                veh.save(update_fields=['status', 'updated_at'])
        elif new_status == Order.Status.DELIVERED:
            notif_type = Notification.NotificationType.DELIVERY_COMPLETED
            for item in confirmed_items:
                item.status = AllocationItem.Status.DELIVERED
                item.save(update_fields=['status', 'updated_at'])
                veh = item.allocation.vehicle
                veh.allocated_packages = max(0, veh.allocated_packages - item.allocated_packages)
                veh.allocated_weight = max(Decimal('0.00'), veh.allocated_weight - item.allocated_weight)
                if veh.status == 'In Transit' and veh.allocated_packages == 0:
                    veh.status = 'Available'
                veh.recalculate_capacity(save=True)

        DeliveryHistory.objects.create(
            order=order,
            previous_status=prev_status,
            new_status=new_status,
            changed_by=request.user,
            note=note or f'Status updated to {new_status}.',
        )
        create_notification(
            recipient=order.customer.user,
            order=order,
            title=f'Order {order.order_id}: {new_status}',
            message=f'Your order {order.order_id} status changed from {prev_status} to {new_status}.',
            notification_type=notif_type,
        )
        return Response(OrderSerializer(order, context={'request': request}).data)

    @action(detail=False, methods=['get'], url_path='export-csv')
    def export_csv(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="orders_report.csv"'
        writer = csv.writer(response)
        writer.writerow([
            'Order ID', 'Customer Name', 'Company', 'Contact Number',
            'Delivery Location', 'Packages', 'Allocated Packages',
            'Pending Packages', 'Total Weight (kg)', 'Urgency',
            'Delivery Date', 'Allocation %', 'Status', 'Created At',
        ])
        for o in queryset:
            writer.writerow([
                o.order_id, o.customer_name, o.company_name, o.contact_number,
                o.delivery_location.name, o.package_quantity, o.allocated_packages,
                o.pending_packages, str(o.total_weight), o.urgency,
                o.required_delivery_date.isoformat(), str(o.allocation_percentage),
                o.status, o.created_at.strftime('%Y-%m-%d %H:%M'),
            ])
        return response

    @action(detail=False, methods=['get'], url_path='export-pdf')
    def export_pdf(self, request):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=landscape(letter), topMargin=24, bottomMargin=24)
        styles = getSampleStyleSheet()
        elements = [
            Paragraph('Smart Logistics — Customer Orders Report', styles['Title']),
            Spacer(1, 10),
        ]
        table_data = [[
            'Order ID', 'Customer', 'Location', 'Qty', 'Alloc',
            'Weight (kg)', 'Urgency', 'Due Date', 'Alloc %', 'Status',
        ]]
        for o in queryset:
            table_data.append([
                o.order_id,
                o.customer_name[:18],
                o.delivery_location.name[:16],
                str(o.package_quantity),
                str(o.allocated_packages),
                str(o.total_weight),
                o.urgency,
                o.required_delivery_date.isoformat(),
                f"{o.allocation_percentage}%",
                o.status,
            ])
        table = Table(table_data, repeatRows=1)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e366b')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
            ('PADDING', (0, 0), (-1, -1), 5),
        ]))
        elements.append(table)
        doc.build(elements)
        buffer.seek(0)
        response = HttpResponse(buffer.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="orders_report.pdf"'
        return response
