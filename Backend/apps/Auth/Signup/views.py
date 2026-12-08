"""Public registration endpoint; requested privileged roles start as Employee."""

import logging

from django.db import DatabaseError, transaction
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.Auth.models import AccessRequest, UserProfile
from apps.Auth.serializers import SignUpSerializer, UserProfileSerializer
from apps.Auth.throttles import SignUpRateThrottle
from apps.common.api.responses import api_response

logger = logging.getLogger(__name__)


class SignUpView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [SignUpRateThrottle]

    def post(self, request):
        try:
            with transaction.atomic():
                serializer = SignUpSerializer(data=request.data)
                serializer.is_valid(raise_exception=True)
                user = serializer.save()
                profile = UserProfile.objects.get(user=user)
                if profile.requested_role == UserProfile.Role.MANAGEMENT:
                    AccessRequest.objects.get_or_create(
                        user=user,
                        status=AccessRequest.Status.PENDING,
                        defaults={
                            "requested_role": UserProfile.Role.MANAGEMENT,
                        },
                    )
        except DatabaseError:
            logger.exception("Could not create an account because of a database error.")
            return api_response(
                success=False,
                message=(
                    "Account creation is temporarily unavailable. "
                    "Check the backend database connection and migrations."
                ),
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return api_response(
            data={
                "user": UserProfileSerializer(profile).data,
                "requestedRole": profile.requested_role,
                "assignedRole": UserProfile.Role.EMPLOYEE,
            },
            message=(
                "Account created with Employee access. "
                "An Admin must change the role before privileged access is available."
            ),
            status_code=status.HTTP_201_CREATED,
        )
