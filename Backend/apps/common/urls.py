"""URL patterns for shared API endpoints."""

from django.urls import path
from django.urls import include

from apps.common.views import HealthCheckView, ManagementActivityView

app_name = "common"

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health"),
    path("activities/", ManagementActivityView.as_view(), name="management-activities"),
    path("auth/", include("apps.Auth.urls")),
    path("", include("apps.Navbar.urls")),
    path("", include("apps.Sidebar.urls")),
    path("knowledge/", include("apps.Sidebar.MainSidebar.KnowledgeBase.urls")),
]

