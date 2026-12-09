from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    order_code = serializers.CharField(source='order.order_id', read_only=True, default=None)

    class Meta:
        model = Notification
        fields = [
            'id', 'order', 'order_code', 'title', 'message',
            'notification_type', 'is_read', 'created_at',
        ]
        read_only_fields = ['id', 'order', 'order_code', 'title', 'message', 'notification_type', 'created_at']
