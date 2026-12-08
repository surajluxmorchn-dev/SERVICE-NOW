"""Shared API views."""

from rest_framework.permissions import AllowAny
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.common.api.responses import api_response
from apps.common.models import ManagementActivity
from apps.common.utils import is_service_staff


class HealthCheckView(APIView):
    """Simple endpoint for checking that the API process is responding."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return api_response(
            data={"status": "ok"},
            message="Service is healthy.",
        )


class ManagementActivityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_service_staff(request.user):
            return api_response(
                success=False,
                message="Management activity is available to Admin and Management accounts.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        activities = ManagementActivity.objects.select_related("actor")[:60]
        return api_response(data=[
            {
                "id": str(activity.pk),
                "actor": activity.actor.get_full_name().strip() or activity.actor.get_username(),
                "action": activity.action,
                "icon": activity.icon,
                "createdAt": activity.created_at.isoformat(),
            }
            for activity in activities
        ])

    def post(self, request):
        if not is_service_staff(request.user):
            return api_response(
                success=False,
                message="Only Admin and Management accounts can record management activity.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        action = request.data.get("action")
        icon = request.data.get("icon")
        if not isinstance(action, str) or not action.strip() or len(action) > 180:
            raise serializers.ValidationError({"action": "Enter a valid activity description."})
        if not isinstance(icon, str) or icon not in ManagementActivity.Icon.values:
            raise serializers.ValidationError({"icon": "Choose a valid activity type."})
        activity = ManagementActivity.objects.create(
            actor=request.user,
            action=action.strip(),
            icon=icon,
        )
        return api_response(
            data={
                "id": str(activity.pk),
                "actor": activity.actor.get_full_name().strip() or activity.actor.get_username(),
                "action": activity.action,
                "icon": activity.icon,
                "createdAt": activity.created_at.isoformat(),
            },
            message="Management activity recorded.",
            status_code=status.HTTP_201_CREATED,
        )

