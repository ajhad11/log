from django.contrib import admin
from .models import Allocation, AllocationCycle, AllocationItem


@admin.register(AllocationCycle)
class AllocationCycleAdmin(admin.ModelAdmin):
    list_display = ('cycle_id', 'trigger_type', 'status', 'total_packages_allocated', 'total_vehicles_used', 'started_at')
    list_filter = ('trigger_type', 'status')


class AllocationItemInline(admin.TabularInline):
    model = AllocationItem
    extra = 0


@admin.register(Allocation)
class AllocationAdmin(admin.ModelAdmin):
    list_display = ('id', 'cycle', 'vehicle', 'primary_location', 'total_assigned_packages', 'total_assigned_weight', 'status')
    list_filter = ('status',)
    inlines = [AllocationItemInline]
