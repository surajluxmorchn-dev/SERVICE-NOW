"""Helpers for consistent API response payloads."""

from rest_framework import status
from rest_framework.response import Response


def api_response(
    *,
    data=None,
    message="Request completed successfully.",
    status_code=status.HTTP_200_OK,
    success=True,
    errors=None,
):
    """Build a consistent response envelope for API views."""
    payload = {
        "success": success,
        "message": message,
        "data": data,
    }
    if errors is not None:
        payload["errors"] = errors
    return Response(payload, status=status_code)

