from django.contrib import admin
from .models import DeliveryHistory, Location, Order, OrderItem


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ('name', 'district', 'zone', 'latitude', 'longitude', 'distance_from_hub_km', 'is_active')
    list_filter = ('zone', 'is_active')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_id', 'customer_name', 'delivery_location', 'package_quantity', 'allocated_packages', 'urgency', 'status')
    list_filter = ('status', 'urgency', 'delivery_location')
    search_fields = ('order_id', 'customer_name', 'company_name')
    inlines = [OrderItemInline]


@admin.register(DeliveryHistory)
class DeliveryHistoryAdmin(admin.ModelAdmin):
    list_display = ('order', 'previous_status', 'new_status', 'changed_by', 'created_at')
    list_filter = ('new_status',)
