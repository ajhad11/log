from decimal import Decimal
from rest_framework import serializers
from .models import Driver, Vehicle


class DriverSerializer(serializers.ModelSerializer):
    class Meta:
        model = Driver
        fields = [
            'id', 'name', 'contact_number', 'license_number',
            'is_active', 'notes', 'created_at', 'updated_at',
        ]


class VehicleSerializer(serializers.ModelSerializer):
    current_location_name = serializers.CharField(
        source='current_location.name', read_only=True, default='Central Hub'
    )
    utilization_weight_pct = serializers.SerializerMethodField()
    utilization_package_pct = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = [
            'id', 'vehicle_id', 'registration_number', 'vehicle_type',
            'max_weight_capacity', 'max_package_capacity',
            'allocated_weight', 'allocated_packages',
            'available_weight_capacity', 'available_package_capacity',
            'utilization_weight_pct', 'utilization_package_pct',
            'current_location', 'current_location_name',
            'driver', 'driver_name', 'driver_contact',
            'status', 'compatible_zones', 'notes',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'allocated_weight', 'allocated_packages',
            'available_weight_capacity', 'available_package_capacity',
            'created_at', 'updated_at',
        ]

    def get_utilization_weight_pct(self, obj):
        if obj.max_weight_capacity <= 0:
            return 0.0
        return round(float(obj.allocated_weight / obj.max_weight_capacity * Decimal('100')), 2)

    def get_utilization_package_pct(self, obj):
        if obj.max_package_capacity <= 0:
            return 0.0
        return round((obj.allocated_packages / obj.max_package_capacity) * 100.0, 2)

    def validate(self, attrs):
        instance = self.instance
        max_wt = attrs.get('max_weight_capacity', instance.max_weight_capacity if instance else None)
        max_pkg = attrs.get('max_package_capacity', instance.max_package_capacity if instance else None)

        if max_wt is not None and max_wt <= Decimal('0'):
            raise serializers.ValidationError({'max_weight_capacity': 'Max weight capacity must be greater than 0.'})
        if max_pkg is not None and max_pkg <= 0:
            raise serializers.ValidationError({'max_package_capacity': 'Max package capacity must be greater than 0.'})

        if instance:
            if max_wt is not None and max_wt < instance.allocated_weight:
                raise serializers.ValidationError({
                    'max_weight_capacity': f'Cannot set capacity below currently allocated weight ({instance.allocated_weight} kg).'
                })
            if max_pkg is not None and max_pkg < instance.allocated_packages:
                raise serializers.ValidationError({
                    'max_package_capacity': f'Cannot set package capacity below currently allocated packages ({instance.allocated_packages}).'
                })
        return attrs
