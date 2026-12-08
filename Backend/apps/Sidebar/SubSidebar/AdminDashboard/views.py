from apps.Sidebar.MainSidebar.Dashboard.views import RoleDashboardView


class AdminDashboardView(RoleDashboardView):
    required_role = "admin"
