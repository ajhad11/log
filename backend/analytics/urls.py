from django.urls import path
from .views import (
    AdminDashboardView,
    AdminReportsView,
    CustomerDashboardView,
    ExportReportView,
    LocationAnalyticsView,
    VehicleUtilizationView,
)

urlpatterns = [
    path('dashboard/', AdminDashboardView.as_view(), name='analytics-dashboard'),
    path('locations/', LocationAnalyticsView.as_view(), name='analytics-locations'),
    path('vehicles/', VehicleUtilizationView.as_view(), name='analytics-vehicles'),
    path('customer-dashboard/', CustomerDashboardView.as_view(), name='analytics-customer-dashboard'),
    path('reports/', AdminReportsView.as_view(), name='analytics-reports'),
    path('reports/export/', ExportReportView.as_view(), name='analytics-reports-export'),
]
