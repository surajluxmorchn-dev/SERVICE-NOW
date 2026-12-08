"""Credential sign-in and current-account endpoints."""

from django.contrib.auth import authenticate, get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.Auth.models import AuthSessionToken, UserProfile
from apps.Auth.Security.services import record_login_attempt, update_security_session
from apps.Auth.serializers import UserProfileSerializer
from apps.Auth.throttles import SignInRateThrottle
from apps.common.api.responses import api_response
from apps.common.utils import user_profile

from apps.Sidebar.models import ManagementTeam

User = get_user_model()


class SignInView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [SignInRateThrottle]

    def post(self, request):
        identifier = request.data.get("email", "")
        password = request.data.get("password", "")
        requested_role = request.data.get("role")
        if not isinstance(identifier, str) or not isinstance(password, str):
            raise serializers.ValidationError({"detail": "Invalid email or password."})

        identifier = identifier.strip()
        if not identifier or not password:
            raise serializers.ValidationError({"detail": "Invalid email or password."})
        account = User.objects.filter(email__iexact=identifier).first()
        if account is None:
            account = User.objects.filter(username__iexact=identifier).first()
        user = (
            authenticate(
                request,
                username=account.get_username(),
                password=password,
            )
            if account is not None
            else None
        )
        if user is None or not user.is_active:
            if account is not None:
                record_login_attempt(account, request, successful=False)
            return api_response(
                success=False,
                message="Invalid email or password.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        profile = user_profile(user)
        if requested_role and requested_role != profile.effective_role:
            record_login_attempt(user, request, successful=False)
            return api_response(
                success=False,
                message="Invalid email or password.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        token = AuthSessionToken.objects.create(user=user)
        record_login_attempt(user, request, successful=True)
        update_security_session(user, token, request)
        return api_response(
            data={
                "token": token.key,
                "user": UserProfileSerializer(profile).data,
            },
            message="Signed in successfully.",
        )


class SignOutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request.auth.delete()
        return api_response(message="Signed out successfully.")


class CurrentAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = user_profile(request.user)
        return api_response(data=UserProfileSerializer(profile).data)


class RoleUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        profile = user_profile(request.user)
        if profile.effective_role != UserProfile.Role.ADMIN:
            return api_response(
                success=False,
                message="Only an Admin can change account roles.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        target = get_object_or_404(User, pk=user_id)
        if target.is_superuser:
            return api_response(
                success=False,
                message="Superuser roles cannot be changed through this endpoint.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        role = request.data.get("role")
        if not isinstance(role, str) or role not in UserProfile.Role.values:
            raise serializers.ValidationError({"role": "Choose a valid account role."})

        target_profile = user_profile(target)
        team_ids = request.data.get("teamIds")
        if team_ids is not None:
            if not isinstance(team_ids, list) or not all(
                type(team_id) is int for team_id in team_ids
            ):
                raise serializers.ValidationError({
                    "teamIds": "Choose valid Management teams."
                })
            if role != UserProfile.Role.MANAGEMENT and team_ids:
                raise serializers.ValidationError({
                    "teamIds": "Only Management accounts can belong to teams."
                })
            teams = ManagementTeam.objects.filter(pk__in=set(team_ids))
            if teams.count() != len(set(team_ids)):
                raise serializers.ValidationError({
                    "teamIds": "Choose valid Management teams."
                })
            target.management_teams.set(teams)
        elif role != UserProfile.Role.MANAGEMENT:
            target.management_teams.clear()
        target_profile.role = role
        target_profile.requested_role = ""
        target_profile.save(update_fields=["role", "requested_role"])
        return api_response(
            data=UserProfileSerializer(target_profile).data,
            message="Account role updated.",
        )


class UserDirectoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if user_profile(request.user).effective_role != UserProfile.Role.ADMIN:
            return api_response(
                success=False,
                message="Only an Admin can view the account directory.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        users = User.objects.select_related("profile").order_by("last_name", "first_name")
        query = request.query_params.get("search")
        if query:
            users = users.filter(
                Q(first_name__icontains=query)
                | Q(last_name__icontains=query)
                | Q(email__icontains=query)
            )

        paginator = PageNumberPagination()
        page = paginator.paginate_queryset(users, request)
        data = []
        for user in page:
            profile = user_profile(user)
            data.append({
                "id": user.pk,
                "name": user.get_full_name().strip() or user.get_username(),
                "email": user.email,
                "role": profile.effective_role,
                "requestedRole": profile.requested_role,
                "employeeId": profile.employee_id,
                "isActive": user.is_active,
                "isSuperuser": user.is_superuser,
                "teamIds": list(user.management_teams.values_list("id", flat=True)),
                "teamNames": list(user.management_teams.values_list("name", flat=True)),
            })
        return api_response(
            data={
                "count": paginator.page.paginator.count,
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "results": data,
            }
        )
