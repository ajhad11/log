from django.db.models import Count, Sum
from django.db.models.functions import Coalesce
from rest_framework import filters, permissions, status, viewsets
from rest_framework.response import Response
from accounts.permissions import IsAdminOrOrderOwner, IsAdminRole
from .models import Customer
from .serializers import AdminCustomerCreateSerializer, CustomerSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['company_name', 'contact_name', 'email', 'contact_number']
    ordering_fields = ['created_at', 'company_name', 'total_orders']

    def get_permissions(self):
        if self.action in ('create', 'destroy'):
            return [IsAdminRole()]
        return [permissions.IsAuthenticated(), IsAdminOrOrderOwner()]

    def get_queryset(self):
        qs = Customer.objects.select_related('user', 'default_location').annotate(
            total_orders=Count('orders', distinct=True),
            total_packages=Coalesce(Sum('orders__package_quantity'), 0),
            allocated_packages=Coalesce(Sum('orders__allocated_packages'), 0),
        )
        user = self.request.user
        if user.role == 'ADMIN' or user.is_superuser:
            return qs
        return qs.filter(user=user)

    def create(self, request, *args, **kwargs):
        serializer = AdminCustomerCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = serializer.save()
        out = CustomerSerializer(
            self.get_queryset().get(pk=customer.pk)
        )
        return Response(out.data, status=status.HTTP_201_CREATED)
