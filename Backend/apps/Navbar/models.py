"""Per-user workspace settings."""

from django.conf import settings
from django.db import models


class WorkspaceSettings(models.Model):
    class TimeFormat(models.TextChoices):
        TWELVE_HOUR = "12-hour", "12-hour"
        TWENTY_FOUR_HOUR = "24-hour", "24-hour"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="workspace_settings",
    )
    email_notifications = models.BooleanField(default=True)
    ticket_updates = models.BooleanField(default=True)
    time_format = models.CharField(
        max_length=10,
        choices=TimeFormat.choices,
        default=TimeFormat.TWELVE_HOUR,
    )
    dashboard_auto_refresh = models.BooleanField(default=False)
    tickets_per_page = models.PositiveSmallIntegerField(default=10)
    confirm_before_ticket_submission = models.BooleanField(default=True)
    show_ticket_ids = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)
