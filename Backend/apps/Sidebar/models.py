"""Service ticket data."""

from django.conf import settings
from django.db import models


class ManagementTeam(models.Model):
    slug = models.SlugField(max_length=48, unique=True)
    name = models.CharField(max_length=100, unique=True)
    description = models.CharField(max_length=240)
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name="management_teams",
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Ticket(models.Model):
    class Priority(models.TextChoices):
        LOW = "Low", "Low"
        MEDIUM = "Medium", "Medium"
        HIGH = "High", "High"
        CRITICAL = "Critical", "Critical"

    class Status(models.TextChoices):
        NEW = "New", "New"
        OPEN = "Open", "Open"
        PENDING = "Pending", "Pending"
        ASSIGNED = "Assigned", "Assigned"
        IN_PROGRESS = "In Progress", "In Progress"
        RESOLVED = "Resolved", "Resolved"
        ON_HOLD = "On Hold", "On Hold"
        OVERDUE = "Overdue", "Overdue"
        CLOSED = "Closed", "Closed"

    ticket_id = models.CharField(max_length=24, unique=True, null=True, blank=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="service_tickets",
    )
    subject = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=80)
    category_group = models.CharField(max_length=40, blank=True, default="")
    impact = models.CharField(max_length=80, blank=True, default="One person")
    affected_service = models.CharField(max_length=120, blank=True)
    contact_method = models.CharField(max_length=40, blank=True, default="Email")
    priority = models.CharField(
        max_length=12,
        choices=Priority.choices,
        default=Priority.MEDIUM,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
    )
    assigned_to = models.CharField(max_length=120, blank=True, default="Unassigned")
    assigned_team = models.ForeignKey(
        ManagementTeam,
        on_delete=models.SET_NULL,
        related_name="tickets",
        null=True,
        blank=True,
    )
    assigned_member = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="assigned_service_tickets",
        null=True,
        blank=True,
    )
    assigned_at = models.DateTimeField(null=True, blank=True)
    resolution_notes = models.TextField(blank=True)
    hold_reason = models.TextField(blank=True)
    delay_reason = models.TextField(blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["owner", "status"]),
            models.Index(fields=["status", "priority"]),
        ]

    def __str__(self):
        return f"{self.ticket_id}: {self.subject}"


class TicketActivity(models.Model):
    class Kind(models.TextChoices):
        CREATED = "created", "Created"
        STATUS = "status", "Status"
        ASSIGNMENT = "assignment", "Assignment"
        COMMENT = "comment", "Comment"
        RESOLUTION = "resolution", "Resolution"
        HOLD = "hold", "On Hold"

    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.CASCADE,
        related_name="activities",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="ticket_activities",
        null=True,
        blank=True,
    )
    kind = models.CharField(max_length=16, choices=Kind.choices)
    previous_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20, blank=True)
    message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["ticket", "-created_at"])]


class TicketNotification(models.Model):
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ticket_notifications",
    )
    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="sent_ticket_notifications",
        null=True,
        blank=True,
    )
    message = models.CharField(max_length=240)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
