"""Rate limits for public account and password-recovery endpoints."""

from rest_framework.throttling import AnonRateThrottle


class SignUpRateThrottle(AnonRateThrottle):
    scope = "signup"


class SignInRateThrottle(AnonRateThrottle):
    scope = "sign_in"


class PasswordResetRateThrottle(AnonRateThrottle):
    scope = "password_reset"


class OTPVerifyRateThrottle(AnonRateThrottle):
    scope = "otp_verify"
