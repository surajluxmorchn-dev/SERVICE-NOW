from django.urls import path

from apps.Auth.OTP.views import VerifyPasswordResetCodeView

urlpatterns = [
    path("otp/verify/", VerifyPasswordResetCodeView.as_view(), name="verify-otp"),
]
