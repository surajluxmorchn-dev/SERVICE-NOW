from django.urls import path

from apps.Sidebar.SubSidebar.EmployeeDashboard.views import EmployeeDashboardView

urlpatterns = [
    path("dashboard/employee/", EmployeeDashboardView.as_view(), name="employee-dashboard"),
]
