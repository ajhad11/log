from django.db import transaction
from django.db.models import Count, Sum
from rest_framework import serializers
from accounts.models import User
from .models import Customer


class CustomerSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    default_location_name = serializers.CharField(source='default_location.name', read_only=True, default='')
    total_orders = serializers.IntegerField(read_only=True, default=0)
    total_packages = serializers.IntegerField(read_only=True, default=0)
    allocated_packages = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Customer
        fields = [
            'id', 'user', 'username', 'company_name', 'contact_name',
            'contact_number', 'email', 'default_location', 'default_location_name',
            'delivery_address', 'gst_number', 'is_active',
            'total_orders', 'total_packages', 'allocated_packages',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']


class AdminCustomerCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, required=False, default='Logistics@123')
    company_name = serializers.CharField(max_length=200)
    contact_name = serializers.CharField(max_length=150)
    contact_number = serializers.CharField(max_length=30)
    default_location = serializers.IntegerField(required=False, allow_null=True)
    delivery_address = serializers.CharField(required=False, allow_blank=True, default='')
    gst_number = serializers.CharField(required=False, allow_blank=True, default='', max_length=50)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('Username already exists.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Email already exists.')
        return value.lower()

    @transaction.atomic
    def create(self, validated_data):
        from orders.models import Location
        loc = None
        if validated_data.get('default_location'):
            loc = Location.objects.filter(pk=validated_data['default_location']).first()

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['contact_name'].split(' ', 1)[0],
            phone=validated_data['contact_number'],
            role=User.Role.CUSTOMER,
        )
        customer = Customer.objects.create(
            user=user,
            company_name=validated_data['company_name'],
            contact_name=validated_data['contact_name'],
            contact_number=validated_data['contact_number'],
            email=validated_data['email'],
            default_location=loc,
            delivery_address=validated_data.get('delivery_address', ''),
            gst_number=validated_data.get('gst_number', ''),
        )
        return customer
