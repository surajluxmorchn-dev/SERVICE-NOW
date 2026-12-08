"""Persisted settings endpoint."""

from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Navbar.Settings.serializers import WorkspaceSettingsSerializer
from apps.Navbar.models import WorkspaceSettings
from apps.common.api.responses import api_response


class WorkspaceSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        settings, _ = WorkspaceSettings.objects.get_or_create(user=request.user)
        return api_response(data=WorkspaceSettingsSerializer(settings).data)

    def patch(self, request):
        settings, _ = WorkspaceSettings.objects.get_or_create(user=request.user)
        serializer = WorkspaceSettingsSerializer(
            settings,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(
            data=serializer.data,
            message="Settings saved successfully.",
        )
