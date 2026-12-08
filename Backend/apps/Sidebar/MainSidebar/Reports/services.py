from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils.dateparse import parse_date
from rest_framework import serializers

from apps.Sidebar.models import ManagementTeam, Ticket

User = get_user_model()
RESOLVED_STATUSES = {Ticket.Status.RESOLVED, Ticket.Status.CLOSED}
ACTIVE_STATUSES = {
    Ticket.Status.NEW,
    Ticket.Status.OPEN,
    Ticket.Status.ASSIGNED,
    Ticket.Status.IN_PROGRESS,
}


def report_tickets(request, *, team_ids=None):
    tickets = Ticket.objects.select_related(
        "owner",
        "assigned_team",
        "assigned_member",
    )
    if team_ids is not None:
        tickets = tickets.filter(assigned_team_id__in=team_ids)

    start = request.query_params.get("from")
    end = request.query_params.get("to")
    if start:
        parsed_start = parse_date(start)
        if not parsed_start:
            raise serializers.ValidationError({"from": "Enter a valid date."})
        tickets = tickets.filter(created_at__date__gte=parsed_start)
    if end:
        parsed_end = parse_date(end)
        if not parsed_end:
            raise serializers.ValidationError({"to": "Enter a valid date."})
        tickets = tickets.filter(created_at__date__lte=parsed_end)
    return tickets.order_by("-created_at", "-id")


def ticket_metrics(ticket):
    processing_minutes = None
    if ticket.assigned_at:
        processing_minutes = round(
            max(0, (ticket.assigned_at - ticket.created_at).total_seconds()) / 60,
            1,
        )
    resolution_minutes = None
    if ticket.resolved_at:
        resolution_minutes = round(
            max(0, (ticket.resolved_at - ticket.created_at).total_seconds()) / 60,
            1,
        )
    return processing_minutes, resolution_minutes


def average(values):
    values = [value for value in values if value is not None]
    return round(sum(values) / len(values), 1) if values else None


def summarize_tickets(tickets):
    tickets = list(tickets)
    statuses = {}
    categories = {}
    daily = {}
    processing_times = []
    resolution_times = []
    for ticket in tickets:
        statuses[ticket.status] = statuses.get(ticket.status, 0) + 1
        category = ticket.category or "Other"
        categories[category] = categories.get(category, 0) + 1
        day = ticket.created_at.date().isoformat()
        daily[day] = daily.get(day, 0) + 1
        processing, resolution = ticket_metrics(ticket)
        processing_times.append(processing)
        resolution_times.append(resolution)
    resolved_count = sum(ticket.status in RESOLVED_STATUSES for ticket in tickets)
    overdue_count = sum(ticket.status == Ticket.Status.OVERDUE for ticket in tickets)
    return {
        "total": len(tickets),
        "resolved": resolved_count,
        "pending": sum(
            ticket.status in {Ticket.Status.NEW, Ticket.Status.PENDING}
            for ticket in tickets
        ),
        "active": sum(ticket.status in ACTIVE_STATUSES for ticket in tickets),
        "overdue": overdue_count,
        "delayed": overdue_count,
        "onHold": sum(ticket.status == Ticket.Status.ON_HOLD for ticket in tickets),
        "averageProcessingMinutes": average(processing_times),
        "averageResolutionMinutes": average(resolution_times),
        "withinExpectedTime": None,
        "slaConfigured": False,
        "byStatus": [
            {"status": status, "count": count}
            for status, count in sorted(statuses.items())
        ],
        "unassigned": sum(ticket.assigned_team_id is None for ticket in tickets),
        "byCategory": [
            {"category": category, "count": count}
            for category, count in sorted(categories.items())
        ],
        "byDay": [
            {"date": day, "count": count}
            for day, count in sorted(daily.items())
        ],
    }


def serialize_ticket_analytics(ticket):
    processing, resolution = ticket_metrics(ticket)
    return {
        "id": ticket.pk,
        "ticketId": ticket.ticket_id,
        "employee": ticket.owner.get_full_name().strip() or ticket.owner.get_username(),
        "employeeId": ticket.owner_id,
        "subject": ticket.subject,
        "description": ticket.description,
        "categoryGroup": ticket.category_group,
        "category": ticket.category,
        "priority": ticket.priority,
        "assignedTeam": ticket.assigned_team.name if ticket.assigned_team_id else "",
        "assignedTeamId": ticket.assigned_team_id,
        "assignedMember": (
            ticket.assigned_member.get_full_name().strip()
            or ticket.assigned_member.get_username()
            if ticket.assigned_member_id
            else ""
        ),
        "assignedMemberId": ticket.assigned_member_id,
        "status": ticket.status,
        "createdAt": ticket.created_at.isoformat(),
        "updatedAt": ticket.updated_at.isoformat(),
        "resolvedAt": ticket.resolved_at.isoformat() if ticket.resolved_at else None,
        "resolutionDetails": ticket.resolution_notes,
        "holdReason": ticket.hold_reason,
        "delayReason": ticket.delay_reason,
        "processingMinutes": processing,
        "resolutionMinutes": resolution,
        "withinExpectedTime": None,
    }


def team_performance(teams, tickets):
    team_tickets = {team.pk: [] for team in teams}
    for ticket in tickets:
        if ticket.assigned_team_id in team_tickets:
            team_tickets[ticket.assigned_team_id].append(ticket)
    result = []
    for team in teams:
        metrics = summarize_tickets(team_tickets[team.pk])
        result.append({
            "id": team.pk,
            "slug": team.slug,
            "name": team.name,
            "description": team.description,
            "members": [
                member.get_full_name().strip() or member.get_username()
                for member in team.members.all()
                if member.is_active
            ],
            **metrics,
        })
    return result


def individual_performance(users, tickets):
    user_tickets = {user.pk: [] for user in users}
    for ticket in tickets:
        if ticket.assigned_member_id in user_tickets:
            user_tickets[ticket.assigned_member_id].append(ticket)
    result = []
    for user in users:
        metrics = summarize_tickets(user_tickets[user.pk])
        result.append({
            "id": user.pk,
            "name": user.get_full_name().strip() or user.get_username(),
            "email": user.email,
            "teams": list(user.management_teams.values_list("name", flat=True)),
            **metrics,
        })
    return result


def organizational_overview(request, tickets):
    tickets = list(tickets)
    teams = list(ManagementTeam.objects.prefetch_related("members").all())
    users = list(
        User.objects.filter(
            is_active=True,
            profile__role="management",
        ).prefetch_related("management_teams").order_by("last_name", "first_name")
    )
    employee_ticket_counts = {}
    for ticket in tickets:
        if ticket.owner_id not in employee_ticket_counts:
            employee_ticket_counts[ticket.owner_id] = {
                "name": ticket.owner.get_full_name().strip() or ticket.owner.get_username(),
                "raised": 0,
                "resolved": 0,
                "overdue": 0,
            }
        stats = employee_ticket_counts[ticket.owner_id]
        stats["raised"] += 1
        stats["resolved"] += ticket.status in RESOLVED_STATUSES
        stats["overdue"] += ticket.status == Ticket.Status.OVERDUE
    return {
        **summarize_tickets(tickets),
        "teams": team_performance(teams, tickets),
        "individuals": individual_performance(users, tickets),
        "employeeStats": list(employee_ticket_counts.values()),
        "slaMessage": "SLA targets are not configured; overdue counts use ticket status.",
    }


def scoped_team_data(team_ids, tickets):
    teams = list(
        ManagementTeam.objects.filter(pk__in=team_ids)
        .prefetch_related("members")
        .order_by("name")
    )
    users = list(
        User.objects.filter(
            is_active=True,
            profile__role="management",
            management_teams__in=teams,
        )
        .distinct()
        .prefetch_related("management_teams")
        .order_by("last_name", "first_name")
    )
    tickets = list(tickets)
    return {
        "teams": team_performance(teams, tickets),
        "individuals": individual_performance(users, tickets),
    }
