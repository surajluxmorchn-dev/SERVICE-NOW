"""Password recovery code verification and password reset."""

import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers

from apps.Auth.models import PasswordResetChallenge

User = get_user_model()


class VerifyPasswordResetCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.RegexField(r"^[0-9]{6}$")

    def validate(self, attrs):
        user = User.objects.filter(email__iexact=attrs["email"].strip()).first()
        challenge = (
            PasswordResetChallenge.objects.filter(user=user, is_used=False)
            .select_for_update()
            .order_by("-created_at")
            .first()
            if user is not None
            else None
        )
        if (
            challenge is None
            or challenge.expires_at <= timezone.now()
            or challenge.verified_at is not None
            or challenge.attempts >= 5
            or not check_password(attrs["code"], challenge.code_hash)
        ):
            if challenge is not None and challenge.attempts < 5:
                challenge.attempts += 1
                challenge.save(update_fields=["attempts"])
            raise serializers.ValidationError(
                {"code": "The verification code is invalid or has expired."}
            )

        attrs["user"] = user
        attrs["challenge"] = challenge
        return attrs

    def create(self, validated_data):
        challenge = validated_data["challenge"]
        token = secrets.token_urlsafe(32)
        challenge.verified_at = timezone.now()
        challenge.recovery_token_hash = make_password(token)
        challenge.recovery_expires_at = timezone.now() + timedelta(minutes=5)
        challenge.save(
            update_fields=[
                "verified_at",
                "recovery_token_hash",
                "recovery_expires_at",
            ]
        )
        return {"recoveryToken": token}


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()
    recoveryToken = serializers.CharField(write_only=True, max_length=128)
    password = serializers.CharField(write_only=True, max_length=128)
    confirmPassword = serializers.CharField(write_only=True, max_length=128)

    def validate(self, attrs):
        if attrs["password"] != attrs["confirmPassword"]:
            raise serializers.ValidationError(
                {"confirmPassword": "The passwords do not match."}
            )
        password = attrs["password"]
        if not (
            8 <= len(password) <= 24
            and any(character.isupper() for character in password)
            and any(character.isdigit() for character in password)
            and any(
                not character.isalnum() and not character.isspace()
                for character in password
            )
        ):
            raise serializers.ValidationError({
                "password": (
                    "Use 8–24 characters, including an uppercase letter, "
                    "a number, and a symbol."
                )
            })

        user = User.objects.filter(email__iexact=attrs["email"].strip()).first()
        challenge = (
            PasswordResetChallenge.objects.filter(
                user=user,
                is_used=False,
                verified_at__isnull=False,
            )
            .select_for_update()
            .order_by("-created_at")
            .first()
            if user is not None
            else None
        )
        if (
            challenge is None
            or challenge.recovery_expires_at is None
            or challenge.recovery_expires_at <= timezone.now()
            or not check_password(
                attrs["recoveryToken"],
                challenge.recovery_token_hash,
            )
        ):
            raise serializers.ValidationError(
                {"recoveryToken": "The password reset authorization is invalid or expired."}
            )

        validate_password(password, user=user)
        attrs["user"] = user
        attrs["challenge"] = challenge
        return attrs

    def create(self, validated_data):
        user = validated_data["user"]
        challenge = validated_data["challenge"]
        user.set_password(validated_data["password"])
        user.save(update_fields=["password"])
        challenge.is_used = True
        challenge.save(update_fields=["is_used"])
        return user
