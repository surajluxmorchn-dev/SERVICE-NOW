from django.urls import path

from apps.Sidebar.SubSidebar.ManagementDashboard.views import ManagementDashboardView

urlpatterns = [
    path(
        "dashboard/management/",
        ManagementDashboardView.as_view(),
        name="management-dashboard",
    ),
]
