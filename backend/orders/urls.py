from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import LocationViewSet, OrderViewSet

router = DefaultRouter()
router.register('locations', LocationViewSet, basename='location')
router.register('', OrderViewSet, basename='order')

urlpatterns = [
    path('', include(router.urls)),
]
