import math
from collections import defaultdict
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from django.db import connection, transaction
from django.utils import timezone
from ortools.sat.python import cp_model
from notifications.models import Notification
from notifications.services import create_notification, notify_admins
from orders.models import DeliveryHistory, Order
from vehicles.models import Vehicle
from .models import Allocation, AllocationCycle, AllocationItem


URGENCY_WEIGHTS = {
    Order.Urgency.CRITICAL: 10000,
    Order.Urgency.HIGH: 5000,
    Order.Urgency.MEDIUM: 2000,
    Order.Urgency.NORMAL: 1000,
}


def compute_next_schedule_time(reference_time=None, interval_minutes=30):
    now = reference_time or timezone.now()
    if interval_minutes == 30:
        if now.minute < 30:
            return now.replace(minute=30, second=0, microsecond=0)
        return (now + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
    return now + timedelta(minutes=interval_minutes)


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def _acquire_db_lock():
    """Acquire a PostgreSQL transaction-level advisory lock to prevent overlapping allocations."""
    if connection.vendor == 'postgresql':
        with connection.cursor() as cursor:
            cursor.execute('SELECT pg_advisory_xact_lock(%s);', [90421030])


def _get_order_remaining_weight(order):
    remaining_wt = Decimal(order.total_weight) - Decimal(order.allocated_weight)
    return max(Decimal('0.00'), remaining_wt)


def _calculate_item_weight(order, packages_to_assign):
    """Proportional weight for `packages_to_assign`, capped cleanly to remaining weight."""
    rem_pkgs = order.pending_packages
    rem_wt = _get_order_remaining_weight(order)
    if rem_pkgs <= 0 or packages_to_assign <= 0:
        return Decimal('0.00')
    if packages_to_assign >= rem_pkgs:
        return rem_wt.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    per_pkg = rem_wt / Decimal(rem_pkgs)
    return (per_pkg * Decimal(packages_to_assign)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def _validate_assignments(assignments, locked_orders_by_id, locked_vehicles_by_id):
    """Step 9: Strict post-solve constraint validation before any DB mutation."""
    order_pkg_totals = defaultdict(int)
    vehicle_pkg_totals = defaultdict(int)
    vehicle_wt_totals = defaultdict(Decimal)

    for a in assignments:
        order = locked_orders_by_id.get(a['order_id'])
        vehicle = locked_vehicles_by_id.get(a['vehicle_id'])
        pkgs = a['allocated_packages']
        wt = Decimal(str(a['allocated_weight']))

        if not order or order.status not in Order.ELIGIBLE_ALLOCATION_STATUSES:
            raise ValueError(f"Order {a['order_id']} is not eligible for allocation.")
        if not vehicle or not vehicle.is_eligible_for_allocation:
            raise ValueError(f"Vehicle {a['vehicle_id']} is not available for allocation.")
        if pkgs <= 0 or wt <= Decimal('0.00'):
            raise ValueError('Allocation packages and weight must be positive.')

        order_pkg_totals[order.id] += pkgs
        vehicle_pkg_totals[vehicle.id] += pkgs
        vehicle_wt_totals[vehicle.id] += wt

    for order_id, total_pkgs in order_pkg_totals.items():
        order = locked_orders_by_id[order_id]
        if total_pkgs > order.pending_packages:
            raise ValueError(
                f"Over-allocation detected for order {order.order_id}: {total_pkgs} > {order.pending_packages}."
            )

    for vehicle_id, total_pkgs in vehicle_pkg_totals.items():
        vehicle = locked_vehicles_by_id[vehicle_id]
        if total_pkgs > vehicle.available_package_capacity:
            raise ValueError(
                f"Package capacity exceeded for vehicle {vehicle.vehicle_id}: {total_pkgs} > {vehicle.available_package_capacity}."
            )
        if vehicle_wt_totals[vehicle_id] > vehicle.available_weight_capacity + Decimal('0.05'):
            raise ValueError(
                f"Weight capacity exceeded for vehicle {vehicle.vehicle_id}: {vehicle_wt_totals[vehicle_id]} > {vehicle.available_weight_capacity}."
            )


def _solve_with_ortools(orders, vehicles):
    """Solve multi-vehicle package allocation using Google OR-Tools CP-SAT."""
    model = cp_model.CpModel()
    today = timezone.localdate()

    # Scale weights to integer units of 0.01 kg (10 grams) for exact integer linear constraints
    SCALE = 100
    order_rem_wt = []
    order_unit_wt_scaled = []
    for o in orders:
        rem_wt = _get_order_remaining_weight(o)
        order_rem_wt.append(rem_wt)
        if o.pending_packages > 0:
            per_pkg = float(rem_wt) / o.pending_packages
            unit_scaled = max(1, math.ceil(per_pkg * SCALE))
        else:
            unit_scaled = 1
        order_unit_wt_scaled.append(unit_scaled)

    veh_rem_wt_scaled = [
        max(0, int(math.floor(float(v.available_weight_capacity) * SCALE)))
        for v in vehicles
    ]

    x = {}
    y = {}
    z = {}
    distances = {}
    warnings = []

    unique_locations = list({o.delivery_location_id: o.delivery_location for o in orders}.values())

    for v_idx, vehicle in enumerate(vehicles):
        for loc in unique_locations:
            z[(loc.id, v_idx)] = model.new_bool_var(f'z_{loc.id}_{v_idx}')

    for o_idx, order in enumerate(orders):
        # Check if any single vehicle can carry even 1 package of this order
        can_fit_anywhere = False
        for v_idx, vehicle in enumerate(vehicles):
            zone_ok = (
                not vehicle.compatible_zones
                or order.delivery_location.zone in vehicle.compatible_zones
                or order.delivery_location.name in vehicle.compatible_zones
            )
            wt_ok = order_unit_wt_scaled[o_idx] <= veh_rem_wt_scaled[v_idx]
            pkg_ok = vehicle.available_package_capacity >= 1

            if zone_ok and wt_ok and pkg_ok:
                can_fit_anywhere = True
                max_assign = min(order.pending_packages, vehicle.available_package_capacity)
                x[(o_idx, v_idx)] = model.new_int_var(0, max_assign, f'x_{o_idx}_{v_idx}')
                y[(o_idx, v_idx)] = model.new_bool_var(f'y_{o_idx}_{v_idx}')

                model.add(x[(o_idx, v_idx)] >= y[(o_idx, v_idx)])
                model.add(x[(o_idx, v_idx)] <= max_assign * y[(o_idx, v_idx)])
                model.add(z[(order.delivery_location_id, v_idx)] >= y[(o_idx, v_idx)])

                if vehicle.current_location:
                    dist = haversine_km(
                        vehicle.current_location.latitude,
                        vehicle.current_location.longitude,
                        order.delivery_location.latitude,
                        order.delivery_location.longitude,
                    )
                else:
                    dist = order.delivery_location.distance_from_hub_km or 20.0
                distances[(o_idx, v_idx)] = dist

        if not can_fit_anywhere:
            warnings.append(
                f"Order {order.order_id} ({order.delivery_location.name}, {order.pending_packages} pkgs) "
                f"exceeds single-package capacity or zone compatibility of all available vehicles."
            )

    # Constraint 1: Never allocate the same package twice
    for o_idx, order in enumerate(orders):
        vars_for_order = [x[(o_idx, v_idx)] for v_idx in range(len(vehicles)) if (o_idx, v_idx) in x]
        if vars_for_order:
            model.add(sum(vars_for_order) <= order.pending_packages)

    # Constraint 2 & 3: Vehicle package and weight capacity limits
    for v_idx, vehicle in enumerate(vehicles):
        pkg_vars = [x[(o_idx, v_idx)] for o_idx in range(len(orders)) if (o_idx, v_idx) in x]
        if pkg_vars:
            model.add(sum(pkg_vars) <= vehicle.available_package_capacity)
            model.add(
                sum(x[(o_idx, v_idx)] * order_unit_wt_scaled[o_idx]
                    for o_idx in range(len(orders)) if (o_idx, v_idx) in x)
                <= veh_rem_wt_scaled[v_idx]
            )

    # Objective: Maximize urgency-weighted packages, group same locations, minimize distance & unnecessary splits
    objective_terms = []
    for (o_idx, v_idx), var in x.items():
        order = orders[o_idx]
        base_reward = URGENCY_WEIGHTS.get(order.urgency, 1000)
        days_left = (order.required_delivery_date - today).days
        deadline_bonus = max(0, 30 - max(days_left, 0)) * 50
        objective_terms.append((base_reward + deadline_bonus) * var)

        dist_penalty = int(distances.get((o_idx, v_idx), 10) * 2)
        split_penalty = 50
        objective_terms.append(-(dist_penalty + split_penalty) * y[(o_idx, v_idx)])

    for (loc_id, v_idx), z_var in z.items():
        objective_terms.append(-400 * z_var)

    if objective_terms:
        model.maximize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 10.0
    solver.parameters.num_search_workers = 4
    status = solver.solve(model)

    assignments = []
    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        for (o_idx, v_idx), var in x.items():
            pkgs = int(solver.value(var))
            if pkgs > 0:
                order = orders[o_idx]
                vehicle = vehicles[v_idx]
                wt = _calculate_item_weight(order, pkgs)
                # Ensure calculated weight stays within scaled upper bound
                max_allowed_wt = Decimal(pkgs * order_unit_wt_scaled[o_idx]) / Decimal(SCALE)
                if wt > max_allowed_wt:
                    wt = max_allowed_wt.quantize(Decimal('0.01'))
                assignments.append({
                    'order_id': order.id,
                    'vehicle_id': vehicle.id,
                    'allocated_packages': pkgs,
                    'allocated_weight': wt,
                    'distance_km': distances.get((o_idx, v_idx), 0.0),
                })

    return assignments, warnings, solver.status_name(status)


def _apply_confirmed_allocations(cycle, approved_by=None):
    """Promote PROPOSED allocations in a cycle to CONFIRMED and update Order/Vehicle states."""
    allocations = list(
        cycle.allocations.select_for_update().select_related('vehicle').prefetch_related('items__order')
    )
    order_ids = set()
    vehicle_ids = set()
    for alloc in allocations:
        vehicle_ids.add(alloc.vehicle_id)
        for item in alloc.items.all():
            order_ids.add(item.order_id)

    orders_map = {o.id: o for o in Order.objects.select_for_update().filter(id__in=order_ids)}
    vehicles_map = {v.id: v for v in Vehicle.objects.select_for_update().filter(id__in=vehicle_ids)}

    # Validate before applying
    flat_items = []
    for alloc in allocations:
        for item in alloc.items.all():
            flat_items.append({
                'order_id': item.order_id,
                'vehicle_id': alloc.vehicle_id,
                'allocated_packages': item.allocated_packages,
                'allocated_weight': item.allocated_weight,
            })
    _validate_assignments(flat_items, orders_map, vehicles_map)

    now = timezone.now()
    affected_orders = set()

    for alloc in allocations:
        vehicle = vehicles_map[alloc.vehicle_id]
        for item in alloc.items.all():
            order = orders_map[item.order_id]
            prev_status = order.status

            order.allocated_packages += item.allocated_packages
            order.allocated_weight += item.allocated_weight
            order.recalculate_allocation_metrics(save=True)

            # Sync OrderItem allocated quantities proportionally
            rem_to_mark = item.allocated_packages
            for oi in order.items.all():
                if rem_to_mark <= 0:
                    break
                avail_oi = max(0, oi.quantity - oi.allocated_quantity)
                take = min(avail_oi, rem_to_mark)
                if take > 0:
                    oi.allocated_quantity += take
                    oi.save(update_fields=['allocated_quantity'])
                    rem_to_mark -= take

            vehicle.allocated_packages += item.allocated_packages
            vehicle.allocated_weight += item.allocated_weight
            vehicle.recalculate_capacity(save=True)

            item.status = AllocationItem.Status.CONFIRMED
            item.save(update_fields=['status', 'updated_at'])

            DeliveryHistory.objects.create(
                order=order,
                previous_status=prev_status,
                new_status=order.status,
                changed_by=approved_by,
                allocation_cycle=cycle,
                note=(
                    f'Allocated {item.allocated_packages} packages ({item.allocated_weight} kg) '
                    f'to vehicle {vehicle.vehicle_id} ({vehicle.registration_number}).'
                ),
                metadata={
                    'vehicle_id': vehicle.vehicle_id,
                    'allocated_packages': item.allocated_packages,
                    'allocated_weight': str(item.allocated_weight),
                },
            )
            affected_orders.add(order.id)

        alloc.status = Allocation.Status.CONFIRMED
        alloc.approved_by = approved_by
        alloc.approved_at = now
        alloc.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])

    for oid in affected_orders:
        order = orders_map[oid]
        if order.status == Order.Status.FULLY_ALLOCATED:
            ntype = Notification.NotificationType.ORDER_FULLY_ALLOCATED
            title = f'Order {order.order_id} Fully Allocated (100%)'
        else:
            ntype = Notification.NotificationType.ORDER_PARTIALLY_ALLOCATED
            title = f'Order {order.order_id} Partially Allocated ({order.allocation_percentage}%)'
        create_notification(
            recipient=order.customer.user,
            order=order,
            title=title,
            message=(
                f'{order.allocated_packages} of {order.package_quantity} packages '
                f'for {order.delivery_location.name} have been allocated to fleet vehicles.'
            ),
            notification_type=ntype,
        )


@transaction.atomic
def run_ai_allocation(trigger_type=AllocationCycle.TriggerType.MANUAL, triggered_by=None, preview=False):
    """
    Execute the 12-step AI Vehicle Allocation Engine using Google OR-Tools.
    Uses PostgreSQL advisory locking + row-level SELECT FOR UPDATE to prevent duplicate runs.
    """
    _acquire_db_lock()

    # Clear stale unapproved preview cycles when running a fresh preview or allocation
    if preview:
        stale_previews = AllocationCycle.objects.filter(
            status=AllocationCycle.Status.PENDING_APPROVAL
        )
        for sp in stale_previews:
            sp.status = AllocationCycle.Status.REJECTED
            sp.completed_at = timezone.now()
            sp.save(update_fields=['status', 'completed_at'])
            sp.allocations.update(status=Allocation.Status.REJECTED)
            AllocationItem.objects.filter(allocation__cycle=sp).update(status=AllocationItem.Status.REJECTED)

    started_at = timezone.now()
    cycle = AllocationCycle.objects.create(
        trigger_type=AllocationCycle.TriggerType.PREVIEW if preview else trigger_type,
        status=AllocationCycle.Status.RUNNING,
        started_at=started_at,
        next_scheduled_at=compute_next_schedule_time(started_at),
        triggered_by=triggered_by,
    )

    try:
        # Lock eligible orders and vehicles
        orders = list(
            Order.objects.select_for_update()
            .select_related('delivery_location', 'customer__user')
            .filter(status__in=Order.ELIGIBLE_ALLOCATION_STATUSES, pending_packages__gt=0)
            .order_by('required_delivery_date', '-created_at')
        )
        vehicles = list(
            Vehicle.objects.select_for_update()
            .select_related('current_location', 'driver')
            .filter(
                status__in=[Vehicle.Status.AVAILABLE, Vehicle.Status.ALLOCATED],
                available_weight_capacity__gt=Decimal('0.00'),
                available_package_capacity__gt=0,
            )
            .order_by('vehicle_id')
        )

        total_orders = len(orders)
        total_pending_pkgs = sum(o.pending_packages for o in orders)

        if not orders or not vehicles:
            warnings = []
            if not orders:
                warnings.append('No pending customer orders require vehicle allocation.')
            if not vehicles:
                warnings.append('No available vehicles with remaining capacity in the fleet.')

            cycle.status = AllocationCycle.Status.COMPLETED if not preview else AllocationCycle.Status.PENDING_APPROVAL
            cycle.completed_at = timezone.now()
            cycle.total_orders_considered = total_orders
            cycle.total_packages_considered = total_pending_pkgs
            cycle.total_packages_allocated = 0
            cycle.total_vehicles_used = 0
            cycle.unallocated_packages = total_pending_pkgs
            cycle.warnings = warnings
            cycle.summary = {
                'solver_status': 'SKIPPED',
                'location_breakdown': [],
                'urgent_orders_count': sum(1 for o in orders if o.urgency in (Order.Urgency.HIGH, Order.Urgency.CRITICAL)),
            }
            cycle.save()
            return cycle

        # Solve with Google OR-Tools CP-SAT
        assignments, warnings, solver_status = _solve_with_ortools(orders, vehicles)

        orders_map = {o.id: o for o in orders}
        vehicles_map = {v.id: v for v in vehicles}
        _validate_assignments(assignments, orders_map, vehicles_map)

        # Group assignments by vehicle
        by_vehicle = defaultdict(list)
        for item in assignments:
            by_vehicle[item['vehicle_id']].append(item)

        location_stats = defaultdict(lambda: {'location': '', 'packages': 0, 'weight': Decimal('0.00'), 'orders': set()})
        total_allocated_pkgs = 0

        for v_id, v_items in by_vehicle.items():
            vehicle = vehicles_map[v_id]
            v_pkgs = sum(i['allocated_packages'] for i in v_items)
            v_wt = sum(Decimal(str(i['allocated_weight'])) for i in v_items)
            max_dist = max((i['distance_km'] for i in v_items), default=0.0)

            loc_counts = defaultdict(int)
            route_locs = []
            for i in v_items:
                o = orders_map[i['order_id']]
                loc_name = o.delivery_location.name
                loc_counts[o.delivery_location_id] += i['allocated_packages']
                if loc_name not in route_locs:
                    route_locs.append(loc_name)

                location_stats[o.delivery_location_id]['location'] = loc_name
                location_stats[o.delivery_location_id]['packages'] += i['allocated_packages']
                location_stats[o.delivery_location_id]['weight'] += Decimal(str(i['allocated_weight']))
                location_stats[o.delivery_location_id]['orders'].add(o.id)

            primary_loc_id = max(loc_counts, key=loc_counts.get) if loc_counts else None
            projected_wt = vehicle.allocated_weight + v_wt
            projected_pkg = vehicle.allocated_packages + v_pkgs

            util_wt_pct = (
                (projected_wt / vehicle.max_weight_capacity * Decimal('100')).quantize(Decimal('0.01'))
                if vehicle.max_weight_capacity > 0 else Decimal('0.00')
            )
            util_pkg_pct = (
                (Decimal(projected_pkg) / Decimal(vehicle.max_package_capacity) * Decimal('100')).quantize(Decimal('0.01'))
                if vehicle.max_package_capacity > 0 else Decimal('0.00')
            )

            alloc = Allocation.objects.create(
                cycle=cycle,
                vehicle=vehicle,
                primary_location_id=primary_loc_id,
                total_assigned_packages=v_pkgs,
                total_assigned_weight=v_wt,
                utilization_weight_pct=util_wt_pct,
                utilization_package_pct=util_pkg_pct,
                status=Allocation.Status.PROPOSED,
                route_locations=route_locs,
                distance_km=max_dist,
                notes=f'OR-Tools optimized route for {", ".join(route_locs)}',
            )

            for i in v_items:
                AllocationItem.objects.create(
                    allocation=alloc,
                    order_id=i['order_id'],
                    allocated_packages=i['allocated_packages'],
                    allocated_weight=i['allocated_weight'],
                    status=AllocationItem.Status.PROPOSED,
                )
            total_allocated_pkgs += v_pkgs

        unallocated_pkgs = max(0, total_pending_pkgs - total_allocated_pkgs)
        if unallocated_pkgs > 0:
            warnings.append(
                f'{unallocated_pkgs} packages remain unallocated due to current fleet weight/package capacity limits.'
            )

        location_breakdown = [
            {
                'location_id': lid,
                'location_name': data['location'],
                'allocated_packages': data['packages'],
                'allocated_weight': float(data['weight']),
                'order_count': len(data['orders']),
            }
            for lid, data in location_stats.items()
        ]

        cycle.total_orders_considered = total_orders
        cycle.total_packages_considered = total_pending_pkgs
        cycle.total_packages_allocated = total_allocated_pkgs
        cycle.total_vehicles_used = len(by_vehicle)
        cycle.unallocated_packages = unallocated_pkgs
        cycle.warnings = warnings
        cycle.summary = {
            'solver_status': solver_status,
            'location_breakdown': location_breakdown,
            'urgent_orders_count': sum(
                1 for o in orders if o.urgency in (Order.Urgency.HIGH, Order.Urgency.CRITICAL)
            ),
            'urgent_packages_count': sum(
                o.pending_packages for o in orders if o.urgency in (Order.Urgency.HIGH, Order.Urgency.CRITICAL)
            ),
        }

        if preview:
            cycle.status = AllocationCycle.Status.PENDING_APPROVAL
            cycle.completed_at = timezone.now()
            cycle.save()
        else:
            _apply_confirmed_allocations(cycle, approved_by=triggered_by)
            cycle.status = AllocationCycle.Status.COMPLETED
            cycle.completed_at = timezone.now()
            cycle.save()
            if total_allocated_pkgs > 0:
                notify_admins(
                    title=f'Allocation Cycle {cycle.cycle_id} Completed',
                    message=(
                        f'Allocated {total_allocated_pkgs} packages across {len(by_vehicle)} vehicles '
                        f'({trigger_type}).'
                    ),
                    notification_type=Notification.NotificationType.ORDER_ALLOCATED,
                )
        return cycle

    except Exception as exc:
        cycle.status = AllocationCycle.Status.FAILED
        cycle.error_message = str(exc)
        cycle.completed_at = timezone.now()
        cycle.save(update_fields=['status', 'error_message', 'completed_at'])
        raise


@transaction.atomic
def approve_allocation_cycle(cycle_id, admin_user):
    """Approve a PENDING_APPROVAL preview cycle and commit assignments to PostgreSQL."""
    _acquire_db_lock()
    cycle = AllocationCycle.objects.select_for_update().get(pk=cycle_id)
    if cycle.status != AllocationCycle.Status.PENDING_APPROVAL:
        raise ValueError(f'Cycle {cycle.cycle_id} is in "{cycle.status}" status and cannot be approved.')

    _apply_confirmed_allocations(cycle, approved_by=admin_user)
    cycle.status = AllocationCycle.Status.APPROVED
    cycle.completed_at = timezone.now()
    cycle.save(update_fields=['status', 'completed_at'])

    notify_admins(
        title=f'Allocation Plan {cycle.cycle_id} Approved',
        message=f'Admin {admin_user.username} approved {cycle.total_packages_allocated} package assignments.',
        notification_type=Notification.NotificationType.DISPATCH_APPROVED,
    )
    return cycle


@transaction.atomic
def reject_allocation_cycle(cycle_id, admin_user, reason=''):
    """Reject a PENDING_APPROVAL preview cycle without affecting orders or vehicles."""
    cycle = AllocationCycle.objects.select_for_update().get(pk=cycle_id)
    if cycle.status != AllocationCycle.Status.PENDING_APPROVAL:
        raise ValueError(f'Cycle {cycle.cycle_id} is in "{cycle.status}" status and cannot be rejected.')

    cycle.status = AllocationCycle.Status.REJECTED
    cycle.completed_at = timezone.now()
    if reason:
        cycle.warnings = list(cycle.warnings) + [f'Rejected by {admin_user.username}: {reason}']
    cycle.save(update_fields=['status', 'completed_at', 'warnings'])
    cycle.allocations.update(status=Allocation.Status.REJECTED)
    AllocationItem.objects.filter(allocation__cycle=cycle).update(status=AllocationItem.Status.REJECTED)
    return cycle
