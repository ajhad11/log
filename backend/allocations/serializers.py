from rest_framework import serializers
from .models import Allocation, AllocationCycle, AllocationItem


class AllocationItemSerializer(serializers.ModelSerializer):
    order_code = serializers.CharField(source='order.order_id', read_only=True)
    customer_name = serializers.CharField(source='order.customer_name', read_only=True)
    company_name = serializers.CharField(source='order.company_name', read_only=True)
    delivery_location = serializers.CharField(source='order.delivery_location.name', read_only=True)
    urgency = serializers.CharField(source='order.urgency', read_only=True)
    required_delivery_date = serializers.DateField(source='order.required_delivery_date', read_only=True)

    class Meta:
        model = AllocationItem
        fields = [
            'id', 'order', 'order_code', 'customer_name', 'company_name',
            'delivery_location', 'urgency', 'required_delivery_date',
            'allocated_packages', 'allocated_weight', 'status', 'created_at',
        ]


class AllocationSerializer(serializers.ModelSerializer):
    vehicle_code = serializers.CharField(source='vehicle.vehicle_id', read_only=True)
    registration_number = serializers.CharField(source='vehicle.registration_number', read_only=True)
    vehicle_type = serializers.CharField(source='vehicle.vehicle_type', read_only=True)
    driver_name = serializers.CharField(source='vehicle.driver_name', read_only=True)
    driver_contact = serializers.CharField(source='vehicle.driver_contact', read_only=True)
    max_weight_capacity = serializers.DecimalField(
        source='vehicle.max_weight_capacity', max_digits=12, decimal_places=2, read_only=True
    )
    max_package_capacity = serializers.IntegerField(
        source='vehicle.max_package_capacity', read_only=True
    )
    primary_location_name = serializers.CharField(
        source='primary_location.name', read_only=True, default='Multiple'
    )
    items = AllocationItemSerializer(many=True, read_only=True)

    class Meta:
        model = Allocation
        fields = [
            'id', 'cycle', 'vehicle', 'vehicle_code', 'registration_number',
            'vehicle_type', 'driver_name', 'driver_contact',
            'max_weight_capacity', 'max_package_capacity',
            'primary_location', 'primary_location_name',
            'total_assigned_packages', 'total_assigned_weight',
            'utilization_weight_pct', 'utilization_package_pct',
            'status', 'route_locations', 'distance_km', 'notes',
            'approved_at', 'items', 'created_at',
        ]


class AllocationCycleSerializer(serializers.ModelSerializer):
    triggered_by_username = serializers.CharField(
        source='triggered_by.username', read_only=True, default='Celery Beat Scheduler'
    )
    allocations = AllocationSerializer(many=True, read_only=True)

    class Meta:
        model = AllocationCycle
        fields = [
            'id', 'cycle_id', 'trigger_type', 'status',
            'started_at', 'completed_at', 'next_scheduled_at',
            'total_orders_considered', 'total_packages_considered',
            'total_packages_allocated', 'total_vehicles_used',
            'unallocated_packages', 'warnings', 'summary',
            'error_message', 'triggered_by_username', 'allocations',
        ]


class AllocationCycleListSerializer(serializers.ModelSerializer):
    triggered_by_username = serializers.CharField(
        source='triggered_by.username', read_only=True, default='Celery Beat Scheduler'
    )

    class Meta:
        model = AllocationCycle
        fields = [
            'id', 'cycle_id', 'trigger_type', 'status',
            'started_at', 'completed_at', 'next_scheduled_at',
            'total_orders_considered', 'total_packages_considered',
            'total_packages_allocated', 'total_vehicles_used',
            'unallocated_packages', 'warnings', 'summary',
            'error_message', 'triggered_by_username',
        ]
