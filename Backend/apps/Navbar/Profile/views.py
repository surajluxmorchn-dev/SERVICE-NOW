"""Authenticated account profile endpoint."""

from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Auth.serializers import UserProfileSerializer
from apps.common.api.responses import api_response
from apps.common.utils import user_profile


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = user_profile(request.user)
        return api_response(data=UserProfileSerializer(profile).data)

    def patch(self, request):
        profile = user_profile(request.user)
        serializer = UserProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(
            data=serializer.data,
            message="Profile updated successfully.",
        )
