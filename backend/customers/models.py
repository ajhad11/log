from django.conf import settings
from django.db import models


class Customer(models.Model):
    """Customer profile linked to a User account."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='customer_profile',
    )
    company_name = models.CharField(max_length=200, db_index=True)
    contact_name = models.CharField(max_length=150, db_index=True)
    contact_number = models.CharField(max_length=30)
    email = models.EmailField(db_index=True)
    default_location = models.ForeignKey(
        'orders.Location',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='customers',
    )
    delivery_address = models.TextField(blank=True, default='')
    gst_number = models.CharField(max_length=50, blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['company_name', 'is_active']),
        ]

    def __str__(self):
        return f"{self.company_name} ({self.contact_name})"
