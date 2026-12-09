from accounts.models import User
from .models import Notification


def create_notification(recipient, title, message, notification_type=Notification.NotificationType.SYSTEM_ALERT, order=None):
    if not recipient:
        return None
    return Notification.objects.create(
        recipient=recipient,
        order=order,
        title=title,
        message=message,
        notification_type=notification_type,
    )


def notify_admins(title, message, notification_type=Notification.NotificationType.SYSTEM_ALERT, order=None):
    admins = User.objects.filter(role=User.Role.ADMIN, is_active=True)
    notifications = [
        Notification(
            recipient=admin,
            order=order,
            title=title,
            message=message,
            notification_type=notification_type,
        )
        for admin in admins
    ]
    if notifications:
        Notification.objects.bulk_create(notifications)
    return len(notifications)
