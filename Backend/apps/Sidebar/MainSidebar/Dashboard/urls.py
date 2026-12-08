from django.urls import include, path

urlpatterns = [
    path("", include("apps.Sidebar.SubSidebar.AdminDashboard.urls")),
    path("", include("apps.Sidebar.SubSidebar.ManagementDashboard.urls")),
    path("", include("apps.Sidebar.SubSidebar.EmployeeDashboard.urls")),
]
