from django.urls import path

from apps.Auth.Access.views import (
    AccessRequestListCreateView,
    AccessRequestReviewView,
)

urlpatterns = [
    path("", AccessRequestListCreateView.as_view(), name="access-requests"),
    path(
        "<int:request_id>/review/",
        AccessRequestReviewView.as_view(),
        name="access-request-review",
    ),
]
