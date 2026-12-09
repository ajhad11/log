from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AllocationCycleViewSet

router = DefaultRouter()
router.register('', AllocationCycleViewSet, basename='allocation-cycle')

urlpatterns = [
    path('', include(router.urls)),
]
