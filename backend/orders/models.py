import uuid
from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


class Location(models.Model):
    """Delivery hub or destination city/district with coordinates."""

    name = models.CharField(max_length=120, unique=True, db_index=True)
    district = models.CharField(max_length=120, blank=True, default='')
    state = models.CharField(max_length=120, default='Kerala')
    zone = models.CharField(max_length=60, default='North', db_index=True)
    latitude = models.FloatField(default=11.2588)
    longitude = models.FloatField(default=75.7804)
    distance_from_hub_km = models.FloatField(default=0.0, validators=[MinValueValidator(0.0)])
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        indexes = [
            models.Index(fields=['zone', 'is_active']),
        ]

    def __str__(self):
        return self.name


def generate_order_id():
    stamp = timezone.now().strftime('%Y%m%d')
    short_uid = uuid.uuid4().hex[:6].upper()
    return f"ORD-{stamp}-{short_uid}"


class Order(models.Model):
    """Customer goods delivery request."""

    class Urgency(models.TextChoices):
        NORMAL = 'Normal', 'Normal'
        MEDIUM = 'Medium', 'Medium'
        HIGH = 'High', 'High'
        CRITICAL = 'Critical', 'Critical'

    class Status(models.TextChoices):
        PENDING = 'Pending', 'Pending'
        WAITING_FOR_ALLOCATION = 'Waiting for Allocation', 'Waiting for Allocation'
        PARTIALLY_ALLOCATED = 'Partially Allocated', 'Partially Allocated'
        FULLY_ALLOCATED = 'Fully Allocated', 'Fully Allocated'
        APPROVED_FOR_DISPATCH = 'Approved for Dispatch', 'Approved for Dispatch'
        DISPATCHED = 'Dispatched', 'Dispatched'
        IN_TRANSIT = 'In Transit', 'In Transit'
        DELIVERED = 'Delivered', 'Delivered'
        CANCELLED = 'Cancelled', 'Cancelled'

    ELIGIBLE_ALLOCATION_STATUSES = [
        Status.PENDING,
        Status.WAITING_FOR_ALLOCATION,
        Status.PARTIALLY_ALLOCATED,
    ]
    LOCKED_STATUSES = [
        Status.APPROVED_FOR_DISPATCH,
        Status.DISPATCHED,
        Status.IN_TRANSIT,
        Status.DELIVERED,
        Status.CANCELLED,
    ]

    order_id = models.CharField(
        max_length=40,
        unique=True,
        default=generate_order_id,
        db_index=True,
    )
    customer = models.ForeignKey(
        'customers.Customer',
        on_delete=models.CASCADE,
        related_name='orders',
    )
    customer_name = models.CharField(max_length=150)
    company_name = models.CharField(max_length=200)
    contact_number = models.CharField(max_length=30)
    delivery_location = models.ForeignKey(
        Location,
        on_delete=models.PROTECT,
        related_name='orders',
    )
    full_delivery_address = models.TextField()
    package_quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    allocated_packages = models.PositiveIntegerField(default=0)
    pending_packages = models.PositiveIntegerField(default=0)
    total_weight = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    allocated_weight = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    urgency = models.CharField(
        max_length=20,
        choices=Urgency.choices,
        default=Urgency.NORMAL,
        db_index=True,
    )
    required_delivery_date = models.DateField(db_index=True)
    special_instructions = models.TextField(blank=True, default='')
    status = models.CharField(
        max_length=35,
        choices=Status.choices,
        default=Status.WAITING_FOR_ALLOCATION,
        db_index=True,
    )
    allocation_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'urgency']),
            models.Index(fields=['delivery_location', 'status']),
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['required_delivery_date', 'status']),
        ]

    def clean(self):
        if self.allocated_packages > self.package_quantity:
            raise ValidationError('Allocated packages cannot exceed total package quantity.')

    def recalculate_allocation_metrics(self, save=True):
        """Sync pending_packages, allocation_percentage, and status from allocated_packages."""
        if self.allocated_packages > self.package_quantity:
            raise ValidationError('Allocated packages cannot exceed package quantity.')
        self.pending_packages = max(0, self.package_quantity - self.allocated_packages)
        if self.package_quantity > 0:
            pct = (Decimal(self.allocated_packages) / Decimal(self.package_quantity)) * Decimal('100')
            self.allocation_percentage = pct.quantize(Decimal('0.01'))
        else:
            self.allocation_percentage = Decimal('0.00')

        if self.status not in self.LOCKED_STATUSES:
            if self.allocated_packages == 0:
                if self.status not in (self.Status.PENDING, self.Status.WAITING_FOR_ALLOCATION):
                    self.status = self.Status.WAITING_FOR_ALLOCATION
            elif self.allocated_packages < self.package_quantity:
                self.status = self.Status.PARTIALLY_ALLOCATED
            else:
                self.status = self.Status.FULLY_ALLOCATED

        if save:
            self.save()

    @property
    def weight_per_package(self):
        if self.package_quantity <= 0:
            return Decimal('0.00')
        return self.total_weight / Decimal(self.package_quantity)

    def save(self, *args, **kwargs):
        if self._state.adding and self.pending_packages == 0 and self.allocated_packages == 0:
            self.pending_packages = self.package_quantity
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.order_id} - {self.company_name} ({self.status})"


class OrderItem(models.Model):
    """Line item breakdown for an Order."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    item_name = models.CharField(max_length=200)
    sku = models.CharField(max_length=80, blank=True, default='')
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    allocated_quantity = models.PositiveIntegerField(default=0)
    unit_weight_kg = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    total_weight_kg = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    category = models.CharField(max_length=100, default='General Goods')
    is_fragile = models.BooleanField(default=False)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f"{self.item_name} x{self.quantity} ({self.order.order_id})"


class DeliveryHistory(models.Model):
    """Audit trail of order status changes and allocation milestones."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='history')
    previous_status = models.CharField(max_length=40, blank=True, default='')
    new_status = models.CharField(max_length=40)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='order_status_changes',
    )
    allocation_cycle = models.ForeignKey(
        'allocations.AllocationCycle',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='delivery_histories',
    )
    note = models.TextField(blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'Delivery histories'
        indexes = [
            models.Index(fields=['order', 'created_at']),
        ]

    def __str__(self):
        return f"{self.order.order_id}: {self.previous_status} -> {self.new_status}"
