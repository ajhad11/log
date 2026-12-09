from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from customers.models import Customer
from orders.models import Location
from .models import User


class UserSerializer(serializers.ModelSerializer):
    customer_id = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()
    contact_name = serializers.SerializerMethodField()
    delivery_address = serializers.SerializerMethodField()
    default_location = serializers.SerializerMethodField()
    gst_number = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'phone', 'is_active', 'created_at',
            'customer_id', 'company_name', 'contact_name',
            'delivery_address', 'default_location', 'gst_number',
        ]
        read_only_fields = ['id', 'role', 'created_at']

    def _get_customer(self, obj):
        return getattr(obj, 'customer_profile', None)

    def get_customer_id(self, obj):
        c = self._get_customer(obj)
        return c.id if c else None

    def get_company_name(self, obj):
        c = self._get_customer(obj)
        return c.company_name if c else ''

    def get_contact_name(self, obj):
        c = self._get_customer(obj)
        return c.contact_name if c else obj.get_full_name() or obj.username

    def get_delivery_address(self, obj):
        c = self._get_customer(obj)
        return c.delivery_address if c else ''

    def get_default_location(self, obj):
        c = self._get_customer(obj)
        return c.default_location_id if c else None

    def get_gst_number(self, obj):
        c = self._get_customer(obj)
        return c.gst_number if c else ''


class CustomerRegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    company_name = serializers.CharField(max_length=200)
    contact_name = serializers.CharField(max_length=150)
    contact_number = serializers.CharField(max_length=30)
    delivery_address = serializers.CharField(required=False, allow_blank=True, default='')
    default_location = serializers.PrimaryKeyRelatedField(
        queryset=Location.objects.all(),
        required=False,
        allow_null=True,
    )
    gst_number = serializers.CharField(required=False, allow_blank=True, default='', max_length=50)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('A user with this username already exists.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value

    @transaction.atomic
    def create(self, validated_data):
        name_parts = validated_data['contact_name'].strip().split(' ', 1)
        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ''

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=first_name,
            last_name=last_name,
            phone=validated_data['contact_number'],
            role=User.Role.CUSTOMER,
        )
        Customer.objects.create(
            user=user,
            company_name=validated_data['company_name'],
            contact_name=validated_data['contact_name'],
            contact_number=validated_data['contact_number'],
            email=validated_data['email'],
            default_location=validated_data.get('default_location'),
            delivery_address=validated_data.get('delivery_address', ''),
            gst_number=validated_data.get('gst_number', ''),
        )
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text='Username or email address')
    password = serializers.CharField(write_only=True)
    expected_role = serializers.ChoiceField(
        choices=['ADMIN', 'CUSTOMER'],
        required=False,
        allow_null=True,
    )

    def validate(self, attrs):
        identifier = attrs.get('identifier', '').strip()
        password = attrs.get('password', '')
        expected_role = attrs.get('expected_role')

        user_obj = (
            User.objects.filter(email__iexact=identifier).first()
            or User.objects.filter(username__iexact=identifier).first()
        )
        if not user_obj:
            raise serializers.ValidationError({'detail': 'Invalid credentials.'})

        user = authenticate(username=user_obj.username, password=password)
        if not user:
            raise serializers.ValidationError({'detail': 'Invalid credentials.'})
        if not user.is_active:
            raise serializers.ValidationError({'detail': 'This account has been deactivated.'})

        if expected_role and user.role != expected_role:
            raise serializers.ValidationError({
                'detail': f'Access denied. This portal is restricted to {expected_role.title()} accounts.'
            })

        refresh = RefreshToken.for_user(user)
        return {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
        }


class ProfileUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    company_name = serializers.CharField(max_length=200, required=False)
    contact_name = serializers.CharField(max_length=150, required=False)
    contact_number = serializers.CharField(max_length=30, required=False)
    delivery_address = serializers.CharField(required=False, allow_blank=True)
    default_location = serializers.PrimaryKeyRelatedField(
        queryset=Location.objects.all(),
        required=False,
        allow_null=True,
    )
    gst_number = serializers.CharField(max_length=50, required=False, allow_blank=True)

    @transaction.atomic
    def update(self, instance, validated_data):
        for field in ('first_name', 'last_name', 'phone'):
            if field in validated_data:
                setattr(instance, field, validated_data[field])
        instance.save()

        customer = getattr(instance, 'customer_profile', None)
        if customer:
            for field in (
                'company_name', 'contact_name', 'contact_number',
                'delivery_address', 'default_location', 'gst_number',
            ):
                if field in validated_data:
                    setattr(customer, field, validated_data[field])
            if 'contact_number' in validated_data and 'phone' not in validated_data:
                instance.phone = validated_data['contact_number']
                instance.save(update_fields=['phone'])
            customer.save()
        return instance


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(min_length=8)

    def validate_new_password(self, value):
        validate_password(value)
        return value
