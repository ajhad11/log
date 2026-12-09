import uuid
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models


class Driver(models.Model):
    """Driver assigned to fleet vehicles."""

    name = models.CharField(max_length=150, db_index=True)
    contact_number = models.CharField(max_length=30)
    license_number = models.CharField(max_length=60, unique=True)
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.license_number})"


def generate_vehicle_id():
    return f"VEH-{uuid.uuid4().hex[:6].upper()}"


class Vehicle(models.Model):
    """Fleet vehicle with weight and package capacities."""

    class Status(models.TextChoices):
        AVAILABLE = 'Available', 'Available'
        ALLOCATED = 'Allocated', 'Allocated'
        IN_TRANSIT = 'In Transit', 'In Transit'
        MAINTENANCE = 'Maintenance', 'Maintenance'

    vehicle_id = models.CharField(
        max_length=40,
        unique=True,
        default=generate_vehicle_id,
        db_index=True,
    )
    registration_number = models.CharField(max_length=40, unique=True, db_index=True)
    vehicle_type = models.CharField(max_length=80, db_index=True)
    max_weight_capacity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('1.00'))],
    )
    max_package_capacity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
        default=100,
    )
    allocated_weight = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    allocated_packages = models.PositiveIntegerField(default=0)
    available_weight_capacity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    available_package_capacity = models.PositiveIntegerField(default=0)
    current_location = models.ForeignKey(
        'orders.Location',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='vehicles',
    )
    driver = models.ForeignKey(
        Driver,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='vehicles',
    )
    driver_name = models.CharField(max_length=150, blank=True, default='')
    driver_contact = models.CharField(max_length=30, blank=True, default='')
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.AVAILABLE,
        db_index=True,
    )
    compatible_zones = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['vehicle_id']
        indexes = [
            models.Index(fields=['status', 'current_location']),
        ]

    def clean(self):
        if self.allocated_weight > self.max_weight_capacity:
            raise ValidationError('Allocated weight cannot exceed maximum weight capacity.')
        if self.allocated_packages > self.max_package_capacity:
            raise ValidationError('Allocated packages cannot exceed maximum package capacity.')

    def recalculate_capacity(self, save=True):
        """Recompute remaining capacities and vehicle availability state."""
        self.available_weight_capacity = max(
            Decimal('0.00'),
            self.max_weight_capacity - self.allocated_weight,
        )
        self.available_package_capacity = max(
            0,
            self.max_package_capacity - self.allocated_packages,
        )
        if self.status not in (self.Status.IN_TRANSIT, self.Status.MAINTENANCE):
            if self.allocated_packages > 0 or self.allocated_weight > Decimal('0.00'):
                self.status = self.Status.ALLOCATED
            else:
                self.status = self.Status.AVAILABLE
        if save:
            self.save()

    @property
    def is_eligible_for_allocation(self):
        return (
            self.status in (self.Status.AVAILABLE, self.Status.ALLOCATED)
            and self.available_weight_capacity > Decimal('0.00')
            and self.available_package_capacity > 0
        )

    def save(self, *args, **kwargs):
        if self.driver and not self.driver_name:
            self.driver_name = self.driver.name
        if self.driver and not self.driver_contact:
            self.driver_contact = self.driver.contact_number
        self.available_weight_capacity = max(
            Decimal('0.00'),
            self.max_weight_capacity - self.allocated_weight,
        )
        self.available_package_capacity = max(
            0,
            self.max_package_capacity - self.allocated_packages,
        )
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.vehicle_id} ({self.registration_number}) - {self.status}"
