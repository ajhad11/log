from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allow access only to authenticated Admin users."""

    message = 'Admin privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == 'ADMIN' or request.user.is_superuser)
        )


class IsCustomerRole(BasePermission):
    """Allow access only to authenticated Customer users."""

    message = 'Customer account is required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'CUSTOMER'
        )


class IsAdminOrOrderOwner(BasePermission):
    """Allow Admins full access, and Customers access only to their own records."""

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'ADMIN' or request.user.is_superuser:
            return True
        if hasattr(obj, 'customer') and hasattr(obj.customer, 'user'):
            return obj.customer.user_id == request.user.id
        if hasattr(obj, 'user'):
            return obj.user_id == request.user.id
        if hasattr(obj, 'recipient'):
            return obj.recipient_id == request.user.id
        return False
