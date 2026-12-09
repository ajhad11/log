from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from allocations.models import AllocationItem
from notifications.models import Notification
from notifications.services import create_notification, notify_admins
from .models import DeliveryHistory, Location, Order, OrderItem


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = [
            'id', 'name', 'district', 'state', 'zone',
            'latitude', 'longitude', 'distance_from_hub_km', 'is_active',
        ]


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            'id', 'item_name', 'sku', 'quantity', 'allocated_quantity',
            'unit_weight_kg', 'total_weight_kg', 'category', 'is_fragile', 'notes',
        ]
        read_only_fields = ['id', 'allocated_quantity']


class DeliveryHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.username', read_only=True, default='System')

    class Meta:
        model = DeliveryHistory
        fields = [
            'id', 'previous_status', 'new_status', 'changed_by_name',
            'allocation_cycle', 'note', 'metadata', 'created_at',
        ]


class OrderAllocationItemSummarySerializer(serializers.ModelSerializer):
    vehicle_id = serializers.CharField(source='allocation.vehicle.vehicle_id', read_only=True)
    registration_number = serializers.CharField(source='allocation.vehicle.registration_number', read_only=True)
    vehicle_type = serializers.CharField(source='allocation.vehicle.vehicle_type', read_only=True)
    driver_name = serializers.CharField(source='allocation.vehicle.driver_name', read_only=True)
    driver_contact = serializers.CharField(source='allocation.vehicle.driver_contact', read_only=True)
    cycle_id = serializers.CharField(source='allocation.cycle.cycle_id', read_only=True)

    class Meta:
        model = AllocationItem
        fields = [
            'id', 'allocation', 'cycle_id', 'vehicle_id', 'registration_number',
            'vehicle_type', 'driver_name', 'driver_contact',
            'allocated_packages', 'allocated_weight', 'status', 'created_at',
        ]


class OrderSerializer(serializers.ModelSerializer):
    delivery_location_name = serializers.CharField(source='delivery_location.name', read_only=True)
    delivery_location_zone = serializers.CharField(source='delivery_location.zone', read_only=True)
    items = OrderItemSerializer(many=True, required=False)
    history = DeliveryHistorySerializer(many=True, read_only=True)
    allocations = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id', 'order_id', 'customer', 'customer_name', 'company_name',
            'contact_number', 'delivery_location', 'delivery_location_name',
            'delivery_location_zone', 'full_delivery_address',
            'package_quantity', 'allocated_packages', 'pending_packages',
            'total_weight', 'allocated_weight', 'urgency',
            'required_delivery_date', 'special_instructions',
            'status', 'allocation_percentage', 'items', 'history', 'allocations',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'order_id', 'allocated_packages', 'pending_packages',
            'allocated_weight', 'allocation_percentage', 'created_at', 'updated_at',
        ]
        extra_kwargs = {
            'customer': {'required': False},
            'customer_name': {'required': False},
            'company_name': {'required': False},
            'contact_number': {'required': False},
        }

    def get_allocations(self, obj):
        qs = obj.allocation_items.filter(
            status__in=[
                AllocationItem.Status.CONFIRMED,
                AllocationItem.Status.DISPATCHED,
                AllocationItem.Status.DELIVERED,
            ]
        ).select_related('allocation__vehicle', 'allocation__cycle')
        return OrderAllocationItemSummarySerializer(qs, many=True).data

    def validate(self, attrs):
        request = self.context.get('request')
        instance = self.instance

        if instance and instance.status in Order.LOCKED_STATUSES:
            raise serializers.ValidationError(
                f'Orders in "{instance.status}" status cannot be edited.'
            )

        pkg_qty = attrs.get('package_quantity', instance.package_quantity if instance else None)
        total_wt = attrs.get('total_weight', instance.total_weight if instance else None)

        if pkg_qty is not None and pkg_qty <= 0:
            raise serializers.ValidationError({'package_quantity': 'Package quantity must be greater than 0.'})
        if total_wt is not None and total_wt <= Decimal('0'):
            raise serializers.ValidationError({'total_weight': 'Total weight must be greater than 0 kg.'})
        if instance and pkg_qty is not None and pkg_qty < instance.allocated_packages:
            raise serializers.ValidationError({
                'package_quantity': f'Cannot set package quantity below already allocated packages ({instance.allocated_packages}).'
            })

        if not instance and request and request.user.role == 'CUSTOMER':
            customer = getattr(request.user, 'customer_profile', None)
            if not customer:
                raise serializers.ValidationError('Customer profile not found for this account.')
            attrs['customer'] = customer
            attrs.setdefault('customer_name', customer.contact_name)
            attrs.setdefault('company_name', customer.company_name)
            attrs.setdefault('contact_number', customer.contact_number)

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        customer = validated_data.get('customer')
        if not customer:
            raise serializers.ValidationError({'customer': 'Customer is required.'})

        validated_data.setdefault('customer_name', customer.contact_name)
        validated_data.setdefault('company_name', customer.company_name)
        validated_data.setdefault('contact_number', customer.contact_number)
        validated_data['status'] = Order.Status.WAITING_FOR_ALLOCATION
        validated_data['allocated_packages'] = 0
        validated_data['pending_packages'] = validated_data['package_quantity']
        validated_data['allocated_weight'] = Decimal('0.00')
        validated_data['allocation_percentage'] = Decimal('0.00')

        order = Order.objects.create(**validated_data)

        if items_data:
            for item in items_data:
                OrderItem.objects.create(order=order, **item)
        else:
            unit_wt = (order.total_weight / Decimal(order.package_quantity)).quantize(Decimal('0.01'))
            if unit_wt <= Decimal('0.00'):
                unit_wt = Decimal('0.01')
            OrderItem.objects.create(
                order=order,
                item_name='Standard Cargo Lot',
                quantity=order.package_quantity,
                unit_weight_kg=unit_wt,
                total_weight_kg=order.total_weight,
                category='General Goods',
            )

        user = self.context['request'].user if self.context.get('request') else None
        DeliveryHistory.objects.create(
            order=order,
            previous_status='',
            new_status=order.status,
            changed_by=user,
            note='Order submitted and queued for AI vehicle allocation.',
        )

        create_notification(
            recipient=order.customer.user,
            order=order,
            title=f'Order {order.order_id} Submitted',
            message=(
                f'Your delivery request for {order.package_quantity} packages '
                f'({order.total_weight} kg) to {order.delivery_location.name} has been received.'
            ),
            notification_type=Notification.NotificationType.ORDER_SUBMITTED,
        )
        notify_admins(
            title=f'New {order.urgency} Order: {order.order_id}',
            message=(
                f'{order.company_name} submitted {order.package_quantity} packages '
                f'({order.total_weight} kg) for {order.delivery_location.name}.'
            ),
            notification_type=Notification.NotificationType.ORDER_SUBMITTED,
            order=order,
        )
        return order

    @transaction.atomic
    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)
        prev_status = instance.status
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.recalculate_allocation_metrics(save=True)

        if items_data is not None and instance.allocated_packages == 0:
            instance.items.all().delete()
            for item in items_data:
                OrderItem.objects.create(order=instance, **item)

        user = self.context['request'].user if self.context.get('request') else None
        DeliveryHistory.objects.create(
            order=instance,
            previous_status=prev_status,
            new_status=instance.status,
            changed_by=user,
            note='Order details updated.',
        )
        return instance
