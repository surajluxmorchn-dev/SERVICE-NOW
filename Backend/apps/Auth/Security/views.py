from django.db import transaction
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Auth.models import AuthSessionToken, LoginHistory
from apps.Auth.Security.serializers import (
    ChangePasswordSerializer,
    LoginHistorySerializer,
    SecuritySessionSerializer,
)
from apps.Auth.Security.services import update_security_session
from apps.common.api.responses import api_response


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            request.user.set_password(serializer.validated_data["newPassword"])
            request.user.save(update_fields=["password"])
            AuthSessionToken.objects.filter(user=request.user).delete()
        return api_response(message="Password changed successfully. Please sign in again.")


class ActiveSessionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        session = update_security_session(request.user, request.auth, request)
        return api_response(
            data={"sessions": [SecuritySessionSerializer(session).data]},
        )

    def delete(self, request):
        request.auth.delete()
        return api_response(message="The current session has been revoked.")


class LoginHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        events = LoginHistory.objects.filter(user=request.user).order_by("-created_at")[:50]
        return api_response(
            data={"events": LoginHistorySerializer(events, many=True).data},
        )
