from django.contrib import admin
from .models import Driver, Vehicle


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = ('name', 'contact_number', 'license_number', 'is_active')
    search_fields = ('name', 'license_number')


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ('vehicle_id', 'registration_number', 'vehicle_type', 'max_weight_capacity', 'available_weight_capacity', 'current_location', 'status')
    list_filter = ('status', 'vehicle_type', 'current_location')
    search_fields = ('vehicle_id', 'registration_number', 'driver_name')
