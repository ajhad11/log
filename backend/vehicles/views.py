from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsAdminRole
from .models import Driver, Vehicle
from .serializers import DriverSerializer, VehicleSerializer


class DriverViewSet(viewsets.ModelViewSet):
    queryset = Driver.objects.all()
    serializer_class = DriverSerializer
    permission_classes = [IsAdminRole]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'contact_number', 'license_number']


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = Vehicle.objects.select_related('current_location', 'driver').all()
    serializer_class = VehicleSerializer
    permission_classes = [IsAdminRole]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'vehicle_type', 'current_location']
    search_fields = ['vehicle_id', 'registration_number', 'vehicle_type', 'driver_name']
    ordering_fields = ['vehicle_id', 'max_weight_capacity', 'available_weight_capacity', 'created_at']

    @action(detail=True, methods=['post'], url_path='update-status')
    def update_status(self, request, pk=None):
        vehicle = self.get_object()
        new_status = request.data.get('status')
        valid_statuses = [c[0] for c in Vehicle.Status.choices]
        if new_status not in valid_statuses:
            return Response(
                {'detail': f'Invalid status. Must be one of: {", ".join(valid_statuses)}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        vehicle.status = new_status
        vehicle.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(vehicle).data)

    @action(detail=True, methods=['post'], url_path='release-capacity')
    def release_capacity(self, request, pk=None):
        """Admin action when a vehicle completes transit and returns to Available."""
        from decimal import Decimal
        vehicle = self.get_object()
        vehicle.allocated_packages = 0
        vehicle.allocated_weight = Decimal('0.00')
        vehicle.status = Vehicle.Status.AVAILABLE
        vehicle.recalculate_capacity(save=True)
        return Response(self.get_serializer(vehicle).data)
