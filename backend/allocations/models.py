import uuid
from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


def generate_cycle_id():
    stamp = timezone.now().strftime('%Y%m%d-%H%M%S')
    return f"CYC-{stamp}-{uuid.uuid4().hex[:4].upper()}"


class AllocationCycle(models.Model):
    """Tracks every automatic, manual, or preview AI allocation run."""

    class TriggerType(models.TextChoices):
        AUTOMATIC = 'AUTOMATIC', 'Automatic (30-min Schedule)'
        MANUAL = 'MANUAL', 'Manual'
        PREVIEW = 'PREVIEW', 'Preview'

    class Status(models.TextChoices):
        RUNNING = 'RUNNING', 'Running'
        PENDING_APPROVAL = 'PENDING_APPROVAL', 'Pending Approval'
        COMPLETED = 'COMPLETED', 'Completed'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        FAILED = 'FAILED', 'Failed'

    cycle_id = models.CharField(
        max_length=50,
        unique=True,
        default=generate_cycle_id,
        db_index=True,
    )
    trigger_type = models.CharField(
        max_length=20,
        choices=TriggerType.choices,
        default=TriggerType.MANUAL,
        db_index=True,
    )
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.RUNNING,
        db_index=True,
    )
    started_at = models.DateTimeField(default=timezone.now, db_index=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    next_scheduled_at = models.DateTimeField(null=True, blank=True)
    total_orders_considered = models.PositiveIntegerField(default=0)
    total_packages_considered = models.PositiveIntegerField(default=0)
    total_packages_allocated = models.PositiveIntegerField(default=0)
    total_vehicles_used = models.PositiveIntegerField(default=0)
    unallocated_packages = models.PositiveIntegerField(default=0)
    warnings = models.JSONField(default=list, blank=True)
    summary = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True, default='')
    triggered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='triggered_allocation_cycles',
    )

    class Meta:
        ordering = ['-started_at']
        indexes = [
            models.Index(fields=['status', 'trigger_type']),
        ]

    def __str__(self):
        return f"{self.cycle_id} ({self.trigger_type} - {self.status})"


class Allocation(models.Model):
    """A vehicle-level load plan produced inside an AllocationCycle."""

    class Status(models.TextChoices):
        PROPOSED = 'PROPOSED', 'Proposed'
        CONFIRMED = 'CONFIRMED', 'Confirmed'
        REJECTED = 'REJECTED', 'Rejected'
        DISPATCHED = 'DISPATCHED', 'Dispatched'
        COMPLETED = 'COMPLETED', 'Completed'

    cycle = models.ForeignKey(
        AllocationCycle,
        on_delete=models.CASCADE,
        related_name='allocations',
    )
    vehicle = models.ForeignKey(
        'vehicles.Vehicle',
        on_delete=models.PROTECT,
        related_name='allocations',
    )
    primary_location = models.ForeignKey(
        'orders.Location',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='allocations',
    )
    total_assigned_packages = models.PositiveIntegerField(default=0)
    total_assigned_weight = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    utilization_weight_pct = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    utilization_package_pct = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PROPOSED,
        db_index=True,
    )
    route_locations = models.JSONField(default=list, blank=True)
    distance_km = models.FloatField(default=0.0)
    notes = models.TextField(blank=True, default='')
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_allocations',
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'vehicle']),
            models.Index(fields=['cycle', 'status']),
        ]

    def __str__(self):
        return f"Allocation #{self.id} -> {self.vehicle.vehicle_id} ({self.status})"


class AllocationItem(models.Model):
    """Links an Allocation (vehicle) to a specific Order (supports splitting across vehicles)."""

    class Status(models.TextChoices):
        PROPOSED = 'PROPOSED', 'Proposed'
        CONFIRMED = 'CONFIRMED', 'Confirmed'
        REJECTED = 'REJECTED', 'Rejected'
        DISPATCHED = 'DISPATCHED', 'Dispatched'
        DELIVERED = 'DELIVERED', 'Delivered'
        CANCELLED = 'CANCELLED', 'Cancelled'

    allocation = models.ForeignKey(
        Allocation,
        on_delete=models.CASCADE,
        related_name='items',
    )
    order = models.ForeignKey(
        'orders.Order',
        on_delete=models.CASCADE,
        related_name='allocation_items',
    )
    order_item = models.ForeignKey(
        'orders.OrderItem',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='allocation_items',
    )
    allocated_packages = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    allocated_weight = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PROPOSED,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['id']
        indexes = [
            models.Index(fields=['order', 'status']),
            models.Index(fields=['allocation', 'status']),
        ]

    def __str__(self):
        return f"{self.order.order_id} -> {self.allocation.vehicle.vehicle_id}: {self.allocated_packages} pkgs"
