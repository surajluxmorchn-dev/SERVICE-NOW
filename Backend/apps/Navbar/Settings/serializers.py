"""Serializer for persisted user preferences."""

from rest_framework import serializers

from apps.Navbar.models import WorkspaceSettings


class WorkspaceSettingsSerializer(serializers.ModelSerializer):
    emailNotifications = serializers.BooleanField(source="email_notifications", required=False)
    ticketUpdates = serializers.BooleanField(source="ticket_updates", required=False)
    timeFormat = serializers.ChoiceField(
        source="time_format",
        choices=WorkspaceSettings.TimeFormat.choices,
        required=False,
    )
    dashboardAutoRefresh = serializers.BooleanField(
        source="dashboard_auto_refresh",
        required=False,
    )
    ticketsPerPage = serializers.ChoiceField(
        source="tickets_per_page",
        choices=(10, 20, 50),
        required=False,
    )
    confirmBeforeTicketSubmission = serializers.BooleanField(
        source="confirm_before_ticket_submission",
        required=False,
    )
    showTicketIds = serializers.BooleanField(source="show_ticket_ids", required=False)

    class Meta:
        model = WorkspaceSettings
        fields = (
            "emailNotifications",
            "ticketUpdates",
            "timeFormat",
            "dashboardAutoRefresh",
            "ticketsPerPage",
            "confirmBeforeTicketSubmission",
            "showTicketIds",
        )
