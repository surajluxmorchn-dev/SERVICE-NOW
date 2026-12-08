"""Consistent formatting for handled Django REST Framework exceptions."""

from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    """Format handled API exceptions using the shared response envelope."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    response.data = {
        "success": False,
        "message": "Request failed.",
        "data": None,
        "errors": response.data,
    }
    return response

