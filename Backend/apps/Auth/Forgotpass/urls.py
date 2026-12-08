from django.urls import path

from apps.Auth.Forgotpass.views import ForgotPasswordView, ResetPasswordView

urlpatterns = [
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot-password"),
    path("forgot-password/reset/", ResetPasswordView.as_view(), name="reset-password"),
]
