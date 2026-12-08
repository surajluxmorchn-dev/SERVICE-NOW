from apps.Sidebar.MainSidebar.Dashboard.views import RoleDashboardView


class ManagementDashboardView(RoleDashboardView):
    required_role = "management"
