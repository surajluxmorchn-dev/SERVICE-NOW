"""Password-recovery OTP verification endpoint."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from django.db import transaction

from apps.Auth.OTP.serializers import VerifyPasswordResetCodeSerializer
from apps.Auth.throttles import OTPVerifyRateThrottle
from apps.common.api.responses import api_response


class VerifyPasswordResetCodeView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [OTPVerifyRateThrottle]

    def post(self, request):
        with transaction.atomic():
            serializer = VerifyPasswordResetCodeSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            result = serializer.save()
        return api_response(
            data=result,
            message="Verification code accepted.",
            status_code=status.HTTP_200_OK,
        )
