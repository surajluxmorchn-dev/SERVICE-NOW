"""Serializers for account registration and profile data."""

import re

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import (
    UserAttributeSimilarityValidator,
    get_default_password_validators,
    validate_password,
)
from rest_framework import serializers

from apps.Auth.models import UserProfile

User = get_user_model()


class SignUpSerializer(serializers.Serializer):
    firstName = serializers.CharField(max_length=150)
    lastName = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, max_length=128)
    confirmPassword = serializers.CharField(write_only=True, max_length=128)
    role = serializers.ChoiceField(choices=UserProfile.Role.choices)
    employeeId = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=32,
    )

    def validate_email(self, value):
        normalized_email = value.strip().lower()
        if User.objects.filter(email__iexact=normalized_email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized_email

    def validate(self, attrs):
        employee_id = attrs.get("employeeId", "").strip().upper()
        if attrs["role"] == UserProfile.Role.EMPLOYEE:
            if not re.fullmatch(
                r"LUX-[A-Z]{2,6}-(?:CHN|BNG|HYD)-[0-9]{3}",
                employee_id,
            ):
                raise serializers.ValidationError({
                    "employeeId": (
                        "Enter an Employee ID in the format "
                        "LUX-<department>-<branch>-<three digits>."
                    )
                })
            if UserProfile.objects.filter(employee_id=employee_id).exists():
                raise serializers.ValidationError({
                    "employeeId": "This employee ID is already registered."
                })
            attrs["employeeId"] = employee_id
        else:
            attrs.pop("employeeId", None)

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

        candidate = User(
            username=attrs["email"],
            email=attrs["email"],
            first_name=attrs["firstName"],
            last_name=attrs["lastName"],
        )
        validators = [
            validator
            for validator in get_default_password_validators()
            if not isinstance(validator, UserAttributeSimilarityValidator)
        ]
        validate_password(
            password,
            user=candidate,
            password_validators=validators,
        )
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirmPassword")
        requested_role = validated_data.pop("role")
        employee_id = validated_data.pop("employeeId", None)
        user = User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["firstName"],
            last_name=validated_data["lastName"],
        )
        UserProfile.objects.create(
            user=user,
            employee_id=employee_id,
            role=UserProfile.Role.EMPLOYEE,
            requested_role=requested_role,
        )
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="user.get_full_name", read_only=True)
    firstName = serializers.CharField(
        source="user.first_name",
        max_length=150,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    lastName = serializers.CharField(
        source="user.last_name",
        max_length=150,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    email = serializers.EmailField(source="user.email", read_only=True)
    employeeId = serializers.CharField(source="employee_id", read_only=True)
    role = serializers.CharField(source="effective_role", read_only=True)
    requestedRole = serializers.CharField(source="requested_role", read_only=True)
    jobTitle = serializers.CharField(
        source="job_title",
        required=False,
        allow_blank=True,
    )
    avatar = serializers.CharField(
        source="avatar_data",
        required=False,
        allow_blank=True,
        max_length=700_000,
    )
    joinedDate = serializers.DateField(source="joined_at", read_only=True)
    updatedDate = serializers.DateTimeField(
        source="updated_at",
        format="%Y-%m-%d",
        read_only=True,
    )

    class Meta:
        model = UserProfile
        fields = (
            "name",
            "firstName",
            "lastName",
            "email",
            "employeeId",
            "role",
            "requestedRole",
            "jobTitle",
            "avatar",
            "phone",
            "location",
            "joinedDate",
            "updatedDate",
            "bio",
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["name"] = instance.display_name
        data["role"] = instance.effective_role
        return data

    def validate_avatar(self, value):
        if value and not value.startswith("data:image/jpeg;base64,"):
            raise serializers.ValidationError("Profile photos must be JPEG data URLs.")
        return value

    def validate_phone(self, value):
        if value and not re.fullmatch(r"[6-9]\d{9}", value):
            raise serializers.ValidationError(
                "Enter a 10-digit mobile number starting with 6, 7, 8, or 9."
            )
        return value

    def validate(self, attrs):
        user = getattr(self.instance, "user", None)
        user_data = attrs.get("user", {})
        first_name = user_data.get("first_name", getattr(user, "first_name", ""))
        last_name = user_data.get("last_name", getattr(user, "last_name", ""))
        errors = {}
        if not f"{first_name} {last_name}".strip():
            errors["firstName"] = "Name is required."
        email = getattr(user, "email", "")
        if not email or not email.strip():
            errors["email"] = "Email address is required."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        if "first_name" in user_data:
            instance.user.first_name = user_data["first_name"]
        if "last_name" in user_data:
            instance.user.last_name = user_data["last_name"]
        if user_data:
            instance.user.save(update_fields=["first_name", "last_name"])
        return super().update(instance, validated_data)

