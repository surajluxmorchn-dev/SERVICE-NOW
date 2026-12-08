from django.urls import path

from apps.Auth.Signin.views import (
    CurrentAccountView,
    RoleUpdateView,
    SignInView,
    SignOutView,
    UserDirectoryView,
)

urlpatterns = [
    path("sign-in/", SignInView.as_view(), name="sign-in"),
    path("sign-out/", SignOutView.as_view(), name="sign-out"),
    path("me/", CurrentAccountView.as_view(), name="current-account"),
    path("users/", UserDirectoryView.as_view(), name="user-directory"),
    path("users/<int:user_id>/role/", RoleUpdateView.as_view(), name="user-role"),
]
