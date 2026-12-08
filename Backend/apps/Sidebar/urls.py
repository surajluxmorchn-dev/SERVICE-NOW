from django.urls import include, path

urlpatterns = [
    path("teams/", include("apps.Sidebar.MainSidebar.Teams.urls")),
    path("tickets/", include("apps.Sidebar.MainSidebar.Tickets.urls")),
    path("", include("apps.Sidebar.MainSidebar.Dashboard.urls")),
    path("", include("apps.Sidebar.MainSidebar.Reports.urls")),
]
