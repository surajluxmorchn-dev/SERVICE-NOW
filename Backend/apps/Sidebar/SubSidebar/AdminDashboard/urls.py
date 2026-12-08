from django.urls import path

from apps.Sidebar.SubSidebar.AdminDashboard.views import AdminDashboardView

urlpatterns = [
    path("dashboard/admin/", AdminDashboardView.as_view(), name="admin-dashboard"),
]
