from apps.Sidebar.MainSidebar.Dashboard.views import RoleDashboardView


class EmployeeDashboardView(RoleDashboardView):
    required_role = "employee"
