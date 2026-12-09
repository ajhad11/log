import csv
from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from io import BytesIO
from django.db.models import Count, Sum
from django.db.models.functions import Coalesce, TruncDate, TruncMonth, TruncWeek
from django.http import HttpResponse
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsAdminRole
from allocations.engine import compute_next_schedule_time
from allocations.models import Allocation, AllocationCycle
from customers.models import Customer
from orders.models import Location, Order
from vehicles.models import Vehicle


def _compute_location_analytics():
    non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)
    grand_total_packages = non_cancelled.aggregate(total=Coalesce(Sum('package_quantity'), 0))['total'] or 0

    rows = (
        non_cancelled.values(
            'delivery_location_id',
            'delivery_location__name',
            'delivery_location__district',
            'delivery_location__zone',
            'delivery_location__latitude',
            'delivery_location__longitude',
        )
        .annotate(
            total_packages=Coalesce(Sum('package_quantity'), 0),
            allocated_packages=Coalesce(Sum('allocated_packages'), 0),
            pending_packages=Coalesce(Sum('pending_packages'), 0),
            total_weight=Coalesce(Sum('total_weight'), Decimal('0.00')),
            order_count=Count('id', distinct=True),
            customer_count=Count('customer', distinct=True),
        )
        .order_by('-total_packages')
    )

    result = []
    for r in rows:
        pct = (
            round((r['total_packages'] / grand_total_packages) * 100.0, 2)
            if grand_total_packages > 0 else 0.0
        )
        result.append({
            'location_id': r['delivery_location_id'],
            'location_name': r['delivery_location__name'],
            'district': r['delivery_location__district'],
            'zone': r['delivery_location__zone'],
            'latitude': r['delivery_location__latitude'],
            'longitude': r['delivery_location__longitude'],
            'total_packages': r['total_packages'],
            'allocated_packages': r['allocated_packages'],
            'pending_packages': r['pending_packages'],
            'total_weight': float(r['total_weight']),
            'order_count': r['order_count'],
            'customer_count': r['customer_count'],
            'percentage': pct,
        })
    return grand_total_packages, result


class AdminDashboardView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        now = timezone.now()
        today = timezone.localdate()
        non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)

        agg = non_cancelled.aggregate(
            total_orders=Count('id'),
            total_packages=Coalesce(Sum('package_quantity'), 0),
            allocated_packages=Coalesce(Sum('allocated_packages'), 0),
            pending_packages=Coalesce(Sum('pending_packages'), 0),
        )
        total_pkgs = agg['total_packages'] or 0
        alloc_pkgs = agg['allocated_packages'] or 0
        overall_pct = round((alloc_pkgs / total_pkgs) * 100.0, 2) if total_pkgs > 0 else 0.0

        urgent_orders = non_cancelled.filter(
            urgency__in=[Order.Urgency.HIGH, Order.Urgency.CRITICAL]
        ).exclude(status__in=[Order.Status.DELIVERED, Order.Status.CANCELLED]).count()

        available_vehicles = Vehicle.objects.filter(
            status__in=[Vehicle.Status.AVAILABLE, Vehicle.Status.ALLOCATED],
            available_package_capacity__gt=0,
        ).count()

        # Daily stats (last 14 days)
        start_14d = today - timedelta(days=13)
        daily_qs = (
            non_cancelled.filter(created_at__date__gte=start_14d)
            .annotate(day=TruncDate('created_at'))
            .values('day')
            .annotate(
                orders=Count('id'),
                packages=Coalesce(Sum('package_quantity'), 0),
                allocated=Coalesce(Sum('allocated_packages'), 0),
            )
            .order_by('day')
        )
        daily_map = {str(d['day']): d for d in daily_qs}
        daily_stats = []
        for i in range(14):
            d = start_14d + timedelta(days=i)
            key = str(d)
            entry = daily_map.get(key, {'orders': 0, 'packages': 0, 'allocated': 0})
            daily_stats.append({
                'date': key,
                'label': d.strftime('%b %d'),
                'orders': entry['orders'],
                'packages': entry['packages'],
                'allocated': entry['allocated'],
            })

        # Weekly stats (last 8 weeks)
        start_8w = today - timedelta(weeks=7)
        weekly_qs = (
            non_cancelled.filter(created_at__date__gte=start_8w)
            .annotate(week=TruncWeek('created_at'))
            .values('week')
            .annotate(
                orders=Count('id'),
                packages=Coalesce(Sum('package_quantity'), 0),
                allocated=Coalesce(Sum('allocated_packages'), 0),
            )
            .order_by('week')
        )
        weekly_stats = [
            {
                'week': w['week'].strftime('%Y-%m-%d') if w['week'] else '',
                'label': w['week'].strftime('Wk %W') if w['week'] else '',
                'orders': w['orders'],
                'packages': w['packages'],
                'allocated': w['allocated'],
            }
            for w in weekly_qs
        ]

        _, location_distribution = _compute_location_analytics()

        # Vehicle capacity utilization
        vehicles = Vehicle.objects.select_related('current_location').all()[:20]
        vehicle_utilization = [
            {
                'id': v.id,
                'vehicle_id': v.vehicle_id,
                'registration_number': v.registration_number,
                'vehicle_type': v.vehicle_type,
                'status': v.status,
                'max_weight_capacity': float(v.max_weight_capacity),
                'allocated_weight': float(v.allocated_weight),
                'available_weight_capacity': float(v.available_weight_capacity),
                'max_package_capacity': v.max_package_capacity,
                'allocated_packages': v.allocated_packages,
                'utilization_pct': round(
                    float(v.allocated_weight / v.max_weight_capacity * Decimal('100')), 2
                ) if v.max_weight_capacity > 0 else 0.0,
            }
            for v in vehicles
        ]

        recent_orders = [
            {
                'id': o.id,
                'order_id': o.order_id,
                'customer_name': o.customer_name,
                'company_name': o.company_name,
                'delivery_location': o.delivery_location.name,
                'package_quantity': o.package_quantity,
                'allocated_packages': o.allocated_packages,
                'allocation_percentage': float(o.allocation_percentage),
                'urgency': o.urgency,
                'status': o.status,
                'required_delivery_date': o.required_delivery_date.isoformat(),
                'created_at': o.created_at,
            }
            for o in Order.objects.select_related('delivery_location').order_by('-created_at')[:8]
        ]

        latest_cycles = [
            {
                'id': c.id,
                'cycle_id': c.cycle_id,
                'trigger_type': c.trigger_type,
                'status': c.status,
                'total_packages_allocated': c.total_packages_allocated,
                'total_vehicles_used': c.total_vehicles_used,
                'started_at': c.started_at,
                'completed_at': c.completed_at,
            }
            for c in AllocationCycle.objects.order_by('-started_at')[:6]
        ]

        last_completed = AllocationCycle.objects.filter(
            status__in=[AllocationCycle.Status.COMPLETED, AllocationCycle.Status.APPROVED]
        ).order_by('-started_at').first()

        return Response({
            'summary': {
                'total_customers': Customer.objects.filter(is_active=True).count(),
                'total_orders': agg['total_orders'] or 0,
                'total_packages': total_pkgs,
                'total_available_vehicles': available_vehicles,
                'allocated_packages': alloc_pkgs,
                'pending_packages': agg['pending_packages'] or 0,
                'urgent_orders': urgent_orders,
                'overall_allocation_percentage': overall_pct,
            },
            'daily_order_stats': daily_stats,
            'weekly_order_stats': weekly_stats,
            'location_distribution': location_distribution,
            'vehicle_utilization': vehicle_utilization,
            'recent_orders': recent_orders,
            'latest_allocation_activity': latest_cycles,
            'automation_status': {
                'interval_minutes': 30,
                'next_scheduled_at': compute_next_schedule_time(now),
                'last_run_at': last_completed.completed_at if last_completed else None,
                'last_run_status': last_completed.status if last_completed else 'IDLE',
                'last_cycle_id': last_completed.cycle_id if last_completed else None,
            },
        })


class LocationAnalyticsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        grand_total, locations_data = _compute_location_analytics()
        today = timezone.localdate()
        non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)

        # Include active locations that might currently have 0 orders
        seen_ids = {l['location_id'] for l in locations_data}
        for loc in Location.objects.filter(is_active=True):
            if loc.id not in seen_ids:
                locations_data.append({
                    'location_id': loc.id,
                    'location_name': loc.name,
                    'district': loc.district,
                    'zone': loc.zone,
                    'latitude': loc.latitude,
                    'longitude': loc.longitude,
                    'total_packages': 0,
                    'allocated_packages': 0,
                    'pending_packages': 0,
                    'total_weight': 0.0,
                    'order_count': 0,
                    'customer_count': 0,
                    'percentage': 0.0,
                })

        # Daily location stats (last 7 days)
        start_7d = today - timedelta(days=6)
        daily_loc_qs = (
            non_cancelled.filter(created_at__date__gte=start_7d)
            .annotate(day=TruncDate('created_at'))
            .values('day', 'delivery_location__name')
            .annotate(packages=Coalesce(Sum('package_quantity'), 0))
            .order_by('day')
        )
        daily_by_day = defaultdict(dict)
        for row in daily_loc_qs:
            daily_by_day[str(row['day'])][row['delivery_location__name']] = row['packages']

        daily_location_stats = []
        for i in range(7):
            d = start_7d + timedelta(days=i)
            key = str(d)
            entry = {'date': d.strftime('%b %d')}
            entry.update(daily_by_day.get(key, {}))
            daily_location_stats.append(entry)

        # Weekly location stats (last 4 weeks)
        start_4w = today - timedelta(weeks=3)
        weekly_loc_qs = (
            non_cancelled.filter(created_at__date__gte=start_4w)
            .annotate(week=TruncWeek('created_at'))
            .values('week', 'delivery_location__name')
            .annotate(packages=Coalesce(Sum('package_quantity'), 0))
            .order_by('week')
        )
        weekly_by_wk = defaultdict(dict)
        for row in weekly_loc_qs:
            if row['week']:
                wk_label = row['week'].strftime('Wk %W')
                weekly_by_wk[wk_label][row['delivery_location__name']] = row['packages']

        weekly_location_stats = [
            {'week': wk, **vals} for wk, vals in weekly_by_wk.items()
        ]

        return Response({
            'total_packages': grand_total,
            'locations': locations_data,
            'daily_location_stats': daily_location_stats,
            'weekly_location_stats': weekly_location_stats,
        })


class VehicleUtilizationView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        vehicles = Vehicle.objects.select_related('current_location', 'driver').all()
        status_counts = defaultdict(int)
        items = []
        for v in vehicles:
            status_counts[v.status] += 1
            wt_pct = round(float(v.allocated_weight / v.max_weight_capacity * Decimal('100')), 2) if v.max_weight_capacity > 0 else 0.0
            pkg_pct = round((v.allocated_packages / v.max_package_capacity) * 100.0, 2) if v.max_package_capacity > 0 else 0.0
            items.append({
                'id': v.id,
                'vehicle_id': v.vehicle_id,
                'registration_number': v.registration_number,
                'vehicle_type': v.vehicle_type,
                'status': v.status,
                'current_location': v.current_location.name if v.current_location else 'Central Hub',
                'max_weight_capacity': float(v.max_weight_capacity),
                'allocated_weight': float(v.allocated_weight),
                'available_weight_capacity': float(v.available_weight_capacity),
                'max_package_capacity': v.max_package_capacity,
                'allocated_packages': v.allocated_packages,
                'available_package_capacity': v.available_package_capacity,
                'weight_utilization_pct': wt_pct,
                'package_utilization_pct': pkg_pct,
            })
        return Response({
            'status_summary': dict(status_counts),
            'vehicles': items,
        })


class CustomerDashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        customer = getattr(request.user, 'customer_profile', None)
        if not customer:
            return Response(
                {'detail': 'Customer profile not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        orders = Order.objects.filter(customer=customer).select_related('delivery_location').prefetch_related(
            'allocation_items__allocation__vehicle'
        )
        non_cancelled = orders.exclude(status=Order.Status.CANCELLED)

        agg = non_cancelled.aggregate(
            total_orders=Count('id'),
            total_packages=Coalesce(Sum('package_quantity'), 0),
            allocated_packages=Coalesce(Sum('allocated_packages'), 0),
            pending_packages=Coalesce(Sum('pending_packages'), 0),
        )
        total_pkgs = agg['total_packages'] or 0
        alloc_pkgs = agg['allocated_packages'] or 0
        alloc_pct = round((alloc_pkgs / total_pkgs) * 100.0, 2) if total_pkgs > 0 else 0.0

        latest_alloc_cycle = AllocationCycle.objects.filter(
            allocations__items__order__customer=customer,
            status__in=[AllocationCycle.Status.COMPLETED, AllocationCycle.Status.APPROVED],
        ).order_by('-completed_at').first()

        status_breakdown = list(
            orders.values('status').annotate(count=Count('id'), packages=Coalesce(Sum('package_quantity'), 0))
        )

        allocation_progress = [
            {
                'id': o.id,
                'order_id': o.order_id,
                'delivery_location': o.delivery_location.name,
                'total_packages': o.package_quantity,
                'allocated_packages': o.allocated_packages,
                'pending_packages': o.pending_packages,
                'allocation_percentage': float(o.allocation_percentage),
                'urgency': o.urgency,
                'status': o.status,
                'required_delivery_date': o.required_delivery_date.isoformat(),
                'vehicles': [
                    {
                        'vehicle_id': ai.allocation.vehicle.vehicle_id,
                        'registration_number': ai.allocation.vehicle.registration_number,
                        'allocated_packages': ai.allocated_packages,
                        'status': ai.status,
                    }
                    for ai in o.allocation_items.filter(status__in=['CONFIRMED', 'DISPATCHED', 'DELIVERED'])
                ],
            }
            for o in non_cancelled.order_by('-created_at')[:15]
        ]

        return Response({
            'customer': {
                'id': customer.id,
                'company_name': customer.company_name,
                'contact_name': customer.contact_name,
            },
            'summary': {
                'total_submitted_orders': orders.count(),
                'active_orders': non_cancelled.count(),
                'total_packages': total_pkgs,
                'allocated_packages': alloc_pkgs,
                'pending_packages': agg['pending_packages'] or 0,
                'allocation_percentage': alloc_pct,
                'latest_allocation_time': latest_alloc_cycle.completed_at if latest_alloc_cycle else None,
            },
            'status_breakdown': status_breakdown,
            'orders_progress': allocation_progress,
        })


class AdminReportsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)

        customer_wise = list(
            non_cancelled.values('customer_id', 'company_name', 'customer_name')
            .annotate(
                order_count=Count('id'),
                total_packages=Coalesce(Sum('package_quantity'), 0),
                allocated_packages=Coalesce(Sum('allocated_packages'), 0),
                pending_packages=Coalesce(Sum('pending_packages'), 0),
                total_weight=Coalesce(Sum('total_weight'), Decimal('0.00')),
            )
            .order_by('-total_packages')
        )
        for c in customer_wise:
            c['total_weight'] = float(c['total_weight'])
            c['allocation_pct'] = round((c['allocated_packages'] / c['total_packages']) * 100, 2) if c['total_packages'] else 0.0

        _, location_wise = _compute_location_analytics()

        urgent_deliveries = [
            {
                'id': o.id,
                'order_id': o.order_id,
                'company_name': o.company_name,
                'delivery_location': o.delivery_location.name,
                'package_quantity': o.package_quantity,
                'pending_packages': o.pending_packages,
                'urgency': o.urgency,
                'status': o.status,
                'required_delivery_date': o.required_delivery_date.isoformat(),
            }
            for o in non_cancelled.filter(urgency__in=[Order.Urgency.HIGH, Order.Urgency.CRITICAL]).select_related('delivery_location').order_by('required_delivery_date')[:50]
        ]

        pending_goods = [
            {
                'id': o.id,
                'order_id': o.order_id,
                'company_name': o.company_name,
                'delivery_location': o.delivery_location.name,
                'package_quantity': o.package_quantity,
                'pending_packages': o.pending_packages,
                'total_weight': float(o.total_weight),
                'urgency': o.urgency,
                'status': o.status,
            }
            for o in non_cancelled.filter(pending_packages__gt=0).select_related('delivery_location').order_by('-pending_packages')[:50]
        ]

        monthly_stats = [
            {
                'month': m['month'].strftime('%Y-%m') if m['month'] else '',
                'orders': m['orders'],
                'packages': m['packages'],
                'allocated': m['allocated'],
            }
            for m in (
                non_cancelled.annotate(month=TruncMonth('created_at'))
                .values('month')
                .annotate(
                    orders=Count('id'),
                    packages=Coalesce(Sum('package_quantity'), 0),
                    allocated=Coalesce(Sum('allocated_packages'), 0),
                )
                .order_by('month')
            )
        ]

        cycles = AllocationCycle.objects.order_by('-started_at')[:20]
        allocation_performance = [
            {
                'cycle_id': c.cycle_id,
                'trigger_type': c.trigger_type,
                'status': c.status,
                'orders_considered': c.total_orders_considered,
                'packages_allocated': c.total_packages_allocated,
                'unallocated_packages': c.unallocated_packages,
                'vehicles_used': c.total_vehicles_used,
                'started_at': c.started_at,
            }
            for c in cycles
        ]

        return Response({
            'customer_wise_goods': customer_wise,
            'location_wise_goods': location_wise,
            'urgent_deliveries': urgent_deliveries,
            'pending_goods': pending_goods,
            'monthly_stats': monthly_stats,
            'allocation_performance': allocation_performance,
        })


class ExportReportView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        fmt = request.query_params.get('format', 'csv').lower()
        report_type = request.query_params.get('report_type', 'summary').lower()
        non_cancelled = Order.objects.exclude(status=Order.Status.CANCELLED)

        if report_type == 'locations':
            _, rows_data = _compute_location_analytics()
            headers = ['Location', 'Zone', 'Orders', 'Customers', 'Total Pkgs', 'Allocated', 'Pending', 'Weight (kg)', 'Share %']
            rows = [
                [
                    r['location_name'], r['zone'], r['order_count'], r['customer_count'],
                    r['total_packages'], r['allocated_packages'], r['pending_packages'],
                    r['total_weight'], f"{r['percentage']}%",
                ]
                for r in rows_data
            ]
            title = 'Location-Wise Load Analytics Report'
        elif report_type == 'vehicles':
            vehicles = Vehicle.objects.select_related('current_location').all()
            headers = ['Vehicle ID', 'Reg No', 'Type', 'Location', 'Max Wt', 'Alloc Wt', 'Max Pkgs', 'Alloc Pkgs', 'Status']
            rows = [
                [
                    v.vehicle_id, v.registration_number, v.vehicle_type,
                    v.current_location.name if v.current_location else 'Central Hub',
                    str(v.max_weight_capacity), str(v.allocated_weight),
                    v.max_package_capacity, v.allocated_packages, v.status,
                ]
                for v in vehicles
            ]
            title = 'Fleet Vehicle Utilization Report'
        else:
            qs = (
                non_cancelled.values('company_name', 'customer_name')
                .annotate(
                    orders=Count('id'),
                    total_pkgs=Coalesce(Sum('package_quantity'), 0),
                    alloc_pkgs=Coalesce(Sum('allocated_packages'), 0),
                    pend_pkgs=Coalesce(Sum('pending_packages'), 0),
                    wt=Coalesce(Sum('total_weight'), Decimal('0.00')),
                )
                .order_by('-total_pkgs')
            )
            headers = ['Company', 'Contact', 'Orders', 'Total Pkgs', 'Allocated Pkgs', 'Pending Pkgs', 'Total Weight (kg)']
            rows = [
                [r['company_name'], r['customer_name'], r['orders'], r['total_pkgs'], r['alloc_pkgs'], r['pend_pkgs'], str(r['wt'])]
                for r in qs
            ]
            title = 'Customer-Wise Logistics Summary Report'

        if fmt == 'pdf':
            buffer = BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=landscape(letter), topMargin=24, bottomMargin=24)
            styles = getSampleStyleSheet()
            elements = [Paragraph(title, styles['Title']), Spacer(1, 10)]
            table_data = [headers] + [[str(c) for c in row] for row in rows]
            table = Table(table_data, repeatRows=1)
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
            resp['Content-Disposition'] = f'attachment; filename="logistics_{report_type}_report.pdf"'
            return resp

        resp = HttpResponse(content_type='text/csv')
        resp['Content-Disposition'] = f'attachment; filename="logistics_{report_type}_report.csv"'
        writer = csv.writer(resp)
        writer.writerow(headers)
        for row in rows:
            writer.writerow(row)
        return resp
