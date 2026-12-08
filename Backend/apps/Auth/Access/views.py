from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Auth.Access.serializers import (
    AccessRequestReviewSerializer,
    AccessRequestSerializer,
)
from apps.Auth.models import AccessRequest, UserProfile
from apps.common.api.responses import api_response
from apps.common.permissions import is_admin
from apps.common.utils import user_profile

User = get_user_model()


class AccessRequestListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if is_admin(request.user):
            requests = AccessRequest.objects.select_related(
                "user",
                "reviewed_by",
            )
        else:
            requests = AccessRequest.objects.filter(user=request.user).select_related(
                "user",
                "reviewed_by",
            )
        return api_response(
            data=AccessRequestSerializer(requests, many=True).data,
        )

    def post(self, request):
        profile = user_profile(request.user)
        if is_admin(request.user) or profile.effective_role == UserProfile.Role.MANAGEMENT:
            return api_response(
                success=False,
                message="This account is not eligible to request Management access.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        requested_role = request.data.get("requestedRole", UserProfile.Role.MANAGEMENT)
        if requested_role != UserProfile.Role.MANAGEMENT:
            raise serializers.ValidationError({
                "requestedRole": "Only Management access can be requested."
            })

        with transaction.atomic():
            User.objects.select_for_update().get(pk=request.user.pk)
            access_request, created = AccessRequest.objects.get_or_create(
                user=request.user,
                status=AccessRequest.Status.PENDING,
                defaults={
                    "requested_role": UserProfile.Role.MANAGEMENT,
                },
            )
            if not profile.requested_role:
                profile.requested_role = UserProfile.Role.MANAGEMENT
                profile.save(update_fields=["requested_role"])

        return api_response(
            data=AccessRequestSerializer(access_request).data,
            message="Management access request submitted.",
            status_code=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class AccessRequestReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, request_id):
        if not is_admin(request.user):
            return api_response(
                success=False,
                message="Only an Admin can review Management access requests.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        serializer = AccessRequestReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            access_request = get_object_or_404(
                AccessRequest.objects.select_for_update().select_related("user"),
                pk=request_id,
            )
            if access_request.user_id == request.user.pk:
                return api_response(
                    success=False,
                    message="An Admin cannot review their own access request.",
                    status_code=status.HTTP_403_FORBIDDEN,
                )
            if access_request.status != AccessRequest.Status.PENDING:
                return api_response(
                    success=False,
                    message="This access request has already been reviewed.",
                    status_code=status.HTTP_409_CONFLICT,
                )

            decision = serializer.validated_data["decision"]
            profile = user_profile(access_request.user)
            if decision == AccessRequest.Status.APPROVED:
                profile.role = UserProfile.Role.MANAGEMENT
                profile.requested_role = ""
                access_request.user.management_teams.set(
                    serializer.validated_data["teams"]
                )
            else:
                profile.requested_role = ""
            profile.save(update_fields=["role", "requested_role"])
            access_request.status = decision
            access_request.reviewed_by = request.user
            access_request.review_comment = serializer.validated_data.get("comment", "")
            access_request.reviewed_at = timezone.now()
            access_request.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "review_comment",
                    "reviewed_at",
                    "updated_at",
                ]
            )

        return api_response(
            data=AccessRequestSerializer(access_request).data,
            message=f"Management access request {decision}.",
        )
