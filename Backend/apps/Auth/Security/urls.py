from django.urls import path

from apps.Auth.Security.views import (
    ActiveSessionsView,
    ChangePasswordView,
    LoginHistoryView,
)

urlpatterns = [
    path("security/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("security/sessions/current/", ActiveSessionsView.as_view(), name="current-security-session"),
    path("security/login-history/", LoginHistoryView.as_view(), name="login-history"),
]
