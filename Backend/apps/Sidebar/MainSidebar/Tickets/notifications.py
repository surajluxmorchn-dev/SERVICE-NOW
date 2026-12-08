from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Sidebar.models import TicketNotification
from apps.common.api.responses import api_response


class TicketNotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        notifications = TicketNotification.objects.filter(
            recipient=request.user
        ).select_related("ticket", "actor")[:50]
        return api_response(data=[
            {
                "id": notification.pk,
                "ticketId": notification.ticket.ticket_id,
                "message": notification.message,
                "createdAt": notification.created_at.isoformat(),
                "readAt": (
                    notification.read_at.isoformat()
                    if notification.read_at
                    else None
                ),
                "actor": (
                    notification.actor.get_full_name().strip()
                    or notification.actor.get_username()
                    if notification.actor_id
                    else "System"
                ),
            }
            for notification in notifications
        ])


class TicketNotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, notification_id):
        notification = get_object_or_404(
            TicketNotification,
            pk=notification_id,
            recipient=request.user,
        )
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at"])
        return api_response(
            data={
                "id": notification.pk,
                "readAt": notification.read_at.isoformat(),
            },
            message="Notification marked as read.",
        )
