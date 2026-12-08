from rest_framework.authentication import TokenAuthentication

from apps.Auth.models import AuthSessionToken


class SessionTokenAuthentication(TokenAuthentication):
    model = AuthSessionToken
