from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app notifications for order lifecycle and allocation events."""

    class NotificationType(models.TextChoices):
        ORDER_SUBMITTED = 'ORDER_SUBMITTED', 'Order Submitted'
        ORDER_ALLOCATED = 'ORDER_ALLOCATED', 'Order Allocated'
        ORDER_PARTIALLY_ALLOCATED = 'ORDER_PARTIALLY_ALLOCATED', 'Order Partially Allocated'
        ORDER_FULLY_ALLOCATED = 'ORDER_FULLY_ALLOCATED', 'Order Fully Allocated'
        DISPATCH_APPROVED = 'DISPATCH_APPROVED', 'Dispatch Approved'
        GOODS_DISPATCHED = 'GOODS_DISPATCHED', 'Goods Dispatched'
        DELIVERY_COMPLETED = 'DELIVERY_COMPLETED', 'Delivery Completed'
        SYSTEM_ALERT = 'SYSTEM_ALERT', 'System Alert'

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    order = models.ForeignKey(
        'orders.Order',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=40,
        choices=NotificationType.choices,
        default=NotificationType.SYSTEM_ALERT,
        db_index=True,
    )
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read']),
        ]

    def __str__(self):
        return f"[{self.notification_type}] {self.title} -> {self.recipient.username}"
