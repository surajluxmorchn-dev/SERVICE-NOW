"""Seed demonstration records into the currently configured database."""

import hashlib
import json
from datetime import date, datetime, time
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.Auth.models import UserProfile
from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle
from apps.Sidebar.models import Ticket

User = get_user_model()
FIXTURE_PATH = Path(__file__).resolve().parents[2] / "fixtures" / "demo_data.json"
EMPLOYEE_DEMO_TICKETS = (
    ("NEW", Ticket.Status.NEW, Ticket.Priority.LOW, "Unassigned", "New request", "Other"),
    ("OPEN", Ticket.Status.OPEN, Ticket.Priority.LOW, "Unassigned", "Account access", "Accounts"),
    ("PENDING", Ticket.Status.PENDING, Ticket.Priority.MEDIUM, "Service Desk", "Email setup", "Email"),
    ("ASSIGNED", Ticket.Status.ASSIGNED, Ticket.Priority.MEDIUM, "Service Desk", "Assigned request", "Hardware"),
    ("INPROG", Ticket.Status.IN_PROGRESS, Ticket.Priority.HIGH, "Service Desk", "Laptop support", "Hardware"),
    ("ONHOLD", Ticket.Status.ON_HOLD, Ticket.Priority.MEDIUM, "Unassigned", "Network access", "Networking"),
    ("OVERDUE", Ticket.Status.OVERDUE, Ticket.Priority.CRITICAL, "Service Desk", "VPN connection", "Networking"),
    ("RESOLVED", Ticket.Status.RESOLVED, Ticket.Priority.LOW, None, "Printer setup", "Hardware"),
    ("CLOSED", Ticket.Status.CLOSED, Ticket.Priority.LOW, None, "Password reset", "Accounts"),
)


class Command(BaseCommand):
    help = "Seed report and per-employee demo tickets and Knowledge Base articles."

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
            tickets = fixture["tickets"]
            articles = fixture["articles"]
        except (OSError, json.JSONDecodeError, KeyError, TypeError) as error:
            raise CommandError(f"Could not read the demo data fixture: {error}") from error

        owner_names = sorted({item["owner"] for item in tickets})
        owners = {
            name: self.get_demo_owner(name)
            for name in owner_names
        }

        created_tickets = 0
        for item in tickets:
            created_at = self.parse_date(item.get("date"))
            ticket, created = Ticket.objects.get_or_create(
                ticket_id=item["ticketId"],
                defaults={
                    "owner": owners[item["owner"]],
                    "subject": item["subject"],
                    "description": item.get("description", ""),
                    "category": item["category"],
                    "impact": item.get("impact", "One person"),
                    "affected_service": item.get("affectedService", ""),
                    "contact_method": item.get("contactMethod", "Email"),
                    "priority": item["priority"],
                    "status": item["status"],
                    "assigned_to": item.get("assignedTo", "Unassigned"),
                },
            )
            if created:
                Ticket.objects.filter(pk=ticket.pk).update(created_at=created_at)
                created_tickets += 1

        created_tickets += self.seed_active_employee_tickets()

        created_articles = 0
        for item in articles:
            article, created = KnowledgeArticle.objects.get_or_create(
                slug=item["slug"],
                defaults={
                    "title": item["title"],
                    "summary": item["summary"],
                    "category": item["category"],
                    "author": item.get("author", "IT Service Desk"),
                    "read_time": item.get("readTime", 1),
                    "tags": item.get("tags", []),
                    "prerequisites": item.get("prerequisites", []),
                    "content": item["content"],
                    "views": item.get("views", 0),
                    "is_published": True,
                },
            )
            if created:
                KnowledgeArticle.objects.filter(pk=article.pk).update(
                    updated_at=self.parse_date(item.get("updatedAt"))
                )
                created_articles += 1

        self.stdout.write(self.style.SUCCESS(
            f"Seeded {created_tickets} tickets and {created_articles} articles. "
            "Existing records were left unchanged."
        ))

    def seed_active_employee_tickets(self):
        created_tickets = 0
        employee_profiles = UserProfile.objects.filter(
            role=UserProfile.Role.EMPLOYEE,
            user__is_active=True,
            user__is_superuser=False,
        ).select_related("user")

        for profile in employee_profiles:
            owner_name = profile.display_name
            owner_hash = hashlib.sha256(
                profile.user.get_username().casefold().encode("utf-8")
            ).hexdigest()[:10].upper()
            for code, ticket_status, priority, assignee, subject, category in EMPLOYEE_DEMO_TICKETS:
                ticket_id = f"TKT-D{owner_hash}-{code}"
                _, created = Ticket.objects.get_or_create(
                    ticket_id=ticket_id,
                    defaults={
                        "owner": profile.user,
                        "subject": f"Demo request - {subject}",
                        "description": (
                            "Sample ticket data for checking the employee ticket "
                            "filters and workflow."
                        ),
                        "category": category,
                        "impact": "One person",
                        "affected_service": subject,
                        "contact_method": "Email",
                        "priority": priority,
                        "status": ticket_status,
                        "assigned_to": assignee or owner_name,
                    },
                )
                created_tickets += int(created)

        return created_tickets


    def get_demo_owner(self, name):
        slug = slugify(name)
        username = f"demo-{slug}@example.invalid"
        first_name, _, last_name = name.partition(" ")
        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                "email": username,
                "first_name": first_name,
                "last_name": last_name,
                "is_active": False,
            },
        )
        if created:
            user.set_unusable_password()
            user.save(update_fields=["password"])

        if user.has_usable_password():
            raise CommandError(
                f"Refusing to use demo account {username}: it has a usable password."
            )
        employee_id = "DEMO-" + hashlib.sha256(name.casefold().encode("utf-8")).hexdigest()[:12].upper()
        profile, _ = UserProfile.objects.get_or_create(
            user=user,
            defaults={
                "employee_id": employee_id,
                "role": UserProfile.Role.EMPLOYEE,
            },
        )
        if profile.effective_role != UserProfile.Role.EMPLOYEE:
            raise CommandError(
                f"Refusing to attach demo tickets to non-employee account {username}."
            )
        if user.is_active:
            user.is_active = False
            user.save(update_fields=["is_active"])
        return user

    @staticmethod
    def parse_date(value):
        try:
            parsed = date.fromisoformat(value)
        except (TypeError, ValueError) as error:
            raise CommandError(f"Invalid demo record date: {value!r}") from error
        timestamp = datetime.combine(parsed, time.min)
        if timezone.is_naive(timestamp):
            return timezone.make_aware(timestamp, timezone.get_current_timezone())
        return timestamp
