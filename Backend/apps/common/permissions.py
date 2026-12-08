"""Shared role and team-scope checks for API views."""

from apps.Auth.models import UserProfile
from apps.common.utils import user_profile


def effective_role(user):
    if not user or not user.is_authenticated:
        return ""
    return user_profile(user).effective_role


def is_admin(user):
    return effective_role(user) == UserProfile.Role.ADMIN


def is_management(user):
    return effective_role(user) == UserProfile.Role.MANAGEMENT


def management_team_ids(user):
    if not is_management(user):
        return []
    return list(user.management_teams.values_list("id", flat=True))


def can_manage_ticket(user, ticket):
    if is_admin(user):
        return True
    return (
        is_management(user)
        and ticket.assigned_team_id is not None
        and user.management_teams.filter(pk=ticket.assigned_team_id).exists()
    )

