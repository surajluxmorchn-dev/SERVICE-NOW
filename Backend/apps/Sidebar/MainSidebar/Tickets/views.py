from django.db import transaction
from django.utils import timezone
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Sidebar.MainSidebar.Tickets.serializers import TicketSerializer
from apps.Sidebar.models import Ticket, TicketActivity, TicketNotification
from apps.common.api.responses import api_response
from apps.common.permissions import is_admin, is_management


def ticket_queryset_for_user(user):
    tickets = Ticket.objects.select_related(
        "owner",
        "assigned_team",
        "assigned_member",
    ).prefetch_related("activities__actor")
    if is_admin(user):
        return tickets
    if is_management(user):
        return tickets
    return tickets.filter(owner=user)


def create_ticket_update_records(ticket, actor, previous_status, previous_team_id,
                                 previous_member_id, comment):
    changes = []
    if previous_status != ticket.status:
        if ticket.status == Ticket.Status.ON_HOLD:
            kind = TicketActivity.Kind.HOLD
            message = ticket.hold_reason
        elif ticket.status in {Ticket.Status.RESOLVED, Ticket.Status.CLOSED}:
            kind = TicketActivity.Kind.RESOLUTION
            message = ticket.resolution_notes
        else:
            kind = TicketActivity.Kind.STATUS
            message = comment
        TicketActivity.objects.create(
            ticket=ticket,
            actor=actor,
            kind=kind,
            previous_status=previous_status,
            new_status=ticket.status,
            message=message,
        )
        changes.append(f"status changed to {ticket.status}")

    if (
        previous_team_id != ticket.assigned_team_id
        or previous_member_id != ticket.assigned_member_id
    ):
        team_name = ticket.assigned_team.name if ticket.assigned_team_id else "Unassigned"
        member_name = (
            ticket.assigned_member.get_full_name().strip()
            or ticket.assigned_member.get_username()
            if ticket.assigned_member_id
            else "Unassigned"
        )
        assignment_message = f"Assigned to {team_name}; {member_name}."
        TicketActivity.objects.create(
            ticket=ticket,
            actor=actor,
            kind=TicketActivity.Kind.ASSIGNMENT,
            message=assignment_message,
        )
        changes.append(f"assignment updated to {team_name}")

    if comment.strip():
        TicketActivity.objects.create(
            ticket=ticket,
            actor=actor,
            kind=TicketActivity.Kind.COMMENT,
            message=comment.strip(),
        )
        changes.append("a progress comment was added")

    if (
        ticket.resolution_notes
        and ticket.resolution_notes != getattr(ticket, "_previous_resolution_notes", "")
        and previous_status == ticket.status
    ):
        TicketActivity.objects.create(
            ticket=ticket,
            actor=actor,
            kind=TicketActivity.Kind.RESOLUTION,
            message=ticket.resolution_notes,
        )
        changes.append("resolution notes were updated")

    if (
        ticket.hold_reason
        and ticket.hold_reason != getattr(ticket, "_previous_hold_reason", "")
        and previous_status == ticket.status == Ticket.Status.ON_HOLD
    ):
        TicketActivity.objects.create(
            ticket=ticket,
            actor=actor,
            kind=TicketActivity.Kind.HOLD,
            message=ticket.hold_reason,
        )
        changes.append("the on-hold reason was updated")

    if changes:
        if previous_status != ticket.status:
            if ticket.status == Ticket.Status.IN_PROGRESS:
                notification_message = (
                    f"Your ticket {ticket.ticket_id} has been reviewed and is now In Progress."
                )
            elif ticket.status == Ticket.Status.ON_HOLD:
                notification_message = (
                    f"Your ticket {ticket.ticket_id} has been placed On Hold."
                    + (f" Reason: {ticket.hold_reason}" if ticket.hold_reason else "")
                )
            elif ticket.status in {Ticket.Status.RESOLVED, Ticket.Status.CLOSED}:
                notification_message = (
                    f"Your ticket {ticket.ticket_id} has been marked as "
                    f"{ticket.status}."
                )
            else:
                notification_message = (
                    f"{ticket.ticket_id}: " + "; ".join(changes) + "."
                )
        else:
            notification_message = f"{ticket.ticket_id}: " + "; ".join(changes) + "."
        TicketNotification.objects.create(
            recipient=ticket.owner,
            ticket=ticket,
            actor=actor,
            message=notification_message,
        )


class TicketListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tickets = ticket_queryset_for_user(request.user)
        status_filter = request.query_params.get("status")
        category = request.query_params.get("category")
        team_id = request.query_params.get("team")
        search = request.query_params.get("search")
        if status_filter:
            tickets = tickets.filter(status__iexact=status_filter)
        if category:
            tickets = tickets.filter(category__iexact=category)
        if team_id:
            tickets = tickets.filter(assigned_team_id=team_id)
        if search:
            tickets = tickets.filter(
                Q(ticket_id__icontains=search)
                | Q(subject__icontains=search)
                | Q(category__icontains=search)
            )

        paginator = PageNumberPagination()
        page = paginator.paginate_queryset(tickets, request)
        return api_response(
            data={
                "count": paginator.page.paginator.count,
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "results": TicketSerializer(
                    page,
                    many=True,
                    context={"request": request},
                ).data,
            }
        )

    def post(self, request):
        serializer = TicketSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save(owner=request.user)
        TicketActivity.objects.create(
            ticket=ticket,
            actor=request.user,
            kind=TicketActivity.Kind.CREATED,
            new_status=ticket.status,
            message="Ticket created.",
        )
        return api_response(
            data=TicketSerializer(
                ticket,
                context={"request": request},
            ).data,
            message="Ticket created.",
            status_code=status.HTTP_201_CREATED,
        )


class TicketDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_ticket(self, request, ticket_id):
        return get_object_or_404(
            ticket_queryset_for_user(request.user),
            ticket_id=ticket_id,
        )

    def get(self, request, ticket_id):
        ticket = self.get_ticket(request, ticket_id)
        return api_response(
            data=TicketSerializer(ticket, context={"request": request}).data
        )

    def patch(self, request, ticket_id):
        with transaction.atomic():
            ticket = self.get_ticket(request, ticket_id)
            previous_status = ticket.status
            previous_team_id = ticket.assigned_team_id
            previous_member_id = ticket.assigned_member_id
            ticket._previous_resolution_notes = ticket.resolution_notes
            ticket._previous_hold_reason = ticket.hold_reason
            serializer = TicketSerializer(
                ticket,
                data=request.data,
                partial=True,
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)
            updated_ticket = serializer.save()
            if (
                updated_ticket.status in {Ticket.Status.RESOLVED, Ticket.Status.CLOSED}
                and updated_ticket.resolved_at is None
            ):
                updated_ticket.resolved_at = timezone.now()
                updated_ticket.save(update_fields=["resolved_at"])
            if updated_ticket.assigned_team_id or updated_ticket.assigned_member_id:
                if updated_ticket.assigned_at is None:
                    updated_ticket.assigned_at = timezone.now()
                    updated_ticket.save(update_fields=["assigned_at"])
            if is_admin(request.user) or is_management(request.user):
                create_ticket_update_records(
                    updated_ticket,
                    request.user,
                    previous_status,
                    previous_team_id,
                    previous_member_id,
                    request.data.get("comment", ""),
                )

        updated_ticket = self.get_ticket(request, ticket_id)
        return api_response(
            data=TicketSerializer(
                updated_ticket,
                context={"request": request},
            ).data,
            message="Ticket updated.",
        )

    def delete(self, request, ticket_id):
        if not is_admin(request.user) and not is_management(request.user):
            return api_response(
                success=False,
                message="Only Admin and authorized Management accounts can remove tickets.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        ticket = self.get_ticket(request, ticket_id)
        ticket.delete()
        return api_response(message="Ticket removed.")
