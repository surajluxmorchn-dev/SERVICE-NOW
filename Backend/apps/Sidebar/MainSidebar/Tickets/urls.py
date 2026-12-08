from django.urls import path

from apps.Sidebar.MainSidebar.Tickets.notifications import (
    TicketNotificationListView,
    TicketNotificationReadView,
)
from apps.Sidebar.MainSidebar.Tickets.views import TicketDetailView, TicketListView

urlpatterns = [
    path("notifications/", TicketNotificationListView.as_view(), name="ticket-notifications"),
    path(
        "notifications/<int:notification_id>/read/",
        TicketNotificationReadView.as_view(),
        name="ticket-notification-read",
    ),
    path("", TicketListView.as_view(), name="tickets"),
    path("<str:ticket_id>/", TicketDetailView.as_view(), name="ticket-detail"),
]
