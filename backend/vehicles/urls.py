from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import DriverViewSet, VehicleViewSet

router = DefaultRouter()
router.register('drivers', DriverViewSet, basename='driver')
router.register('', VehicleViewSet, basename='vehicle')

urlpatterns = [
    path('', include(router.urls)),
]
