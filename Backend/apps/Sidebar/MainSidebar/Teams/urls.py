from django.urls import path

from apps.Sidebar.MainSidebar.Teams.views import ManagementTeamListView

urlpatterns = [
    path("", ManagementTeamListView.as_view(), name="management-teams"),
]
