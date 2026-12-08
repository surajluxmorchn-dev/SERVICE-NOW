"""Shared models used by cross-app features."""

from django.conf import settings
from django.db import models


class ManagementActivity(models.Model):
    class Icon(models.TextChoices):
        REPORT = "report", "Report"
        TEAM = "team", "Team"
        TICKETS = "tickets", "Tickets"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="management_activities",
    )
    action = models.CharField(max_length=180)
    icon = models.CharField(max_length=12, choices=Icon.choices)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.actor}: {self.action}"

