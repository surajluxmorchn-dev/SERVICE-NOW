from django.urls import path

from apps.Navbar.Settings.views import WorkspaceSettingsView

urlpatterns = [
    path("settings/", WorkspaceSettingsView.as_view(), name="settings"),
]
