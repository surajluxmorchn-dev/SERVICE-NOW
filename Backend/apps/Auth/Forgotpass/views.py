"""Email OTP request and password reset endpoints."""

import logging
import secrets
import smtplib
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.Auth.models import AuthSessionToken, PasswordResetChallenge
from apps.Auth.OTP.serializers import PasswordResetSerializer
from apps.Auth.throttles import PasswordResetRateThrottle
from apps.common.api.responses import api_response

logger = logging.getLogger(__name__)
User = get_user_model()


class ForgotPasswordView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        email = request.data.get("email")
        if not isinstance(email, str) or "@" not in email:
            raise serializers.ValidationError({"email": "Enter a valid email address."})

        user = User.objects.filter(email__iexact=email.strip()).first()
        if user is not None and user.is_active:
            code = f"{secrets.randbelow(1_000_000):06d}"
            now = timezone.now()
            PasswordResetChallenge.objects.filter(
                user=user,
                is_used=False,
            ).update(is_used=True)
            PasswordResetChallenge.objects.create(
                user=user,
                code_hash=make_password(code),
                expires_at=now + timedelta(minutes=10),
            )
            try:
                send_mail(
                    subject="Your Lux Service Now password reset code",
                    message=(
                        f"Your password reset code is {code}. "
                        "It expires in 10 minutes. If you did not request this, "
                        "you can ignore this message."
                    ),
                    from_email=None,
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except (OSError, smtplib.SMTPException):
                logger.exception("Could not send a password reset email.")
                return api_response(
                    success=False,
                    message="The reset email could not be sent. Please try again later.",
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return api_response(
            data=None,
            message="If the account exists, a verification code has been sent.",
            status_code=status.HTTP_202_ACCEPTED,
        )


class ResetPasswordView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        with transaction.atomic():
            serializer = PasswordResetSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            user = serializer.save()
        AuthSessionToken.objects.filter(user=user).delete()
        return api_response(message="Password reset successfully. Please sign in again.")
