"""Small helpers shared across feature APIs."""

from django.contrib.auth import get_user_model
from django.db.models import Count, Q

from apps.Auth.models import UserProfile


def employee_accounts():
    return get_user_model().objects.filter(
        is_superuser=False,
        profile__role=UserProfile.Role.EMPLOYEE,
    )


def user_profile(user):
    try:
        return user.profile
    except UserProfile.DoesNotExist:
        profile, _ = UserProfile.objects.get_or_create(
            user=user,
            defaults={
                "role": (
                    UserProfile.Role.ADMIN
                    if user.is_superuser
                    else UserProfile.Role.EMPLOYEE
                )
            },
        )
        user.profile = profile
        return profile


def user_role(user):
    return user_profile(user).effective_role


def is_service_staff(user):
    return user.is_authenticated and user_role(user) in {
        UserProfile.Role.ADMIN,
        UserProfile.Role.MANAGEMENT,
    }

