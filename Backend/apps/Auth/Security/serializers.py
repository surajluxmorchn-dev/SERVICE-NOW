from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.Auth.models import LoginHistory, SecuritySession


class ChangePasswordSerializer(serializers.Serializer):
    currentPassword = serializers.CharField(write_only=True, trim_whitespace=False)
    newPassword = serializers.CharField(write_only=True, trim_whitespace=False)
    confirmPassword = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["currentPassword"]):
            raise serializers.ValidationError({
                "currentPassword": "The current password is incorrect.",
            })
        if attrs["newPassword"] != attrs["confirmPassword"]:
            raise serializers.ValidationError({
                "confirmPassword": "The new passwords do not match.",
            })
        if attrs["newPassword"] == attrs["currentPassword"]:
            raise serializers.ValidationError({
                "newPassword": "Choose a password different from your current password.",
            })

        try:
            validate_password(attrs["newPassword"], user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"newPassword": error.messages}) from error
        return attrs


class SecuritySessionSerializer(serializers.ModelSerializer):
    ipAddress = serializers.IPAddressField(source="ip_address", allow_null=True)
    userAgent = serializers.CharField(source="user_agent")
    createdAt = serializers.DateTimeField(source="created_at")
    lastActivityAt = serializers.DateTimeField(source="last_activity_at")

    class Meta:
        model = SecuritySession
        fields = ("id", "ipAddress", "userAgent", "createdAt", "lastActivityAt")


class LoginHistorySerializer(serializers.ModelSerializer):
    ipAddress = serializers.IPAddressField(source="ip_address", allow_null=True)
    userAgent = serializers.CharField(source="user_agent")
    createdAt = serializers.DateTimeField(source="created_at")

    class Meta:
        model = LoginHistory
        fields = ("id", "ipAddress", "userAgent", "successful", "createdAt")
