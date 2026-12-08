from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Auth.models import UserProfile
from apps.Sidebar.models import ManagementTeam
from apps.common.api.responses import api_response
from apps.common.permissions import is_admin, is_management


class ManagementTeamListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        admin = is_admin(request.user)
        if not admin and not is_management(request.user):
            return api_response(
                success=False,
                message="Management teams are available to Admin and Management accounts.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        teams = ManagementTeam.objects.prefetch_related("members__profile")
        if not admin:
            teams = teams.filter(members=request.user)

        return api_response(data=[
            {
                "id": team.pk,
                "slug": team.slug,
                "name": team.name,
                "description": team.description,
                "members": [
                    {
                        "id": member.pk,
                        "name": member.get_full_name().strip() or member.get_username(),
                        "email": member.email,
                    }
                    for member in team.members.filter(
                        is_active=True,
                        profile__role=UserProfile.Role.MANAGEMENT,
                    ).order_by("last_name", "first_name")
                ],
            }
            for team in teams
        ])
