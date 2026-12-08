import ipaddress

from apps.Auth.models import LoginHistory, SecuritySession


def get_request_metadata(request):
    raw_ip = request.META.get("REMOTE_ADDR", "")
    try:
        ip_address = str(ipaddress.ip_address(raw_ip)) if raw_ip else None
    except ValueError:
        ip_address = None

    return {
        "ip_address": ip_address,
        "user_agent": request.META.get("HTTP_USER_AGENT", "")[:512],
    }


def record_login_attempt(user, request, *, successful):
    LoginHistory.objects.create(
        user=user,
        successful=successful,
        **get_request_metadata(request),
    )


def update_security_session(user, token, request):
    session, _ = SecuritySession.objects.update_or_create(
        token=token,
        defaults={
            "user": user,
            **get_request_metadata(request),
        },
    )
    return session
