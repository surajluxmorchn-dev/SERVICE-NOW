from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers

from apps.Sidebar.MainSidebar.Tickets.services import (
    get_category_group,
    get_team_for_category,
)
from apps.Sidebar.models import (
    ManagementTeam,
    Ticket,
    TicketActivity,
)
from apps.common.permissions import is_management, management_team_ids
from apps.common.utils import is_service_staff

User = get_user_model()


class TicketSerializer(serializers.ModelSerializer):
    ticketId = serializers.CharField(source="ticket_id", read_only=True)
    employee = serializers.SerializerMethodField()
    date = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)
    category = serializers.CharField(required=False, allow_blank=True, max_length=80)
    categoryGroup = serializers.CharField(source="category_group", read_only=True)
    affectedService = serializers.CharField(
        source="affected_service",
        required=False,
        allow_blank=True,
    )
    contactMethod = serializers.CharField(
        source="contact_method",
        required=False,
        allow_blank=True,
    )
    assignedTo = serializers.CharField(
        source="assigned_to",
        required=False,
        allow_blank=True,
    )
    assignedTeamId = serializers.PrimaryKeyRelatedField(
        source="assigned_team",
        queryset=ManagementTeam.objects.all(),
        required=False,
        allow_null=True,
        write_only=True,
    )
    assignedTeam = serializers.SerializerMethodField()
    assignedMemberId = serializers.PrimaryKeyRelatedField(
        source="assigned_member",
        queryset=User.objects.filter(
            is_active=True,
            profile__role="management",
        ),
        required=False,
        allow_null=True,
        write_only=True,
    )
    assignedMember = serializers.SerializerMethodField()
    assignedAt = serializers.DateTimeField(source="assigned_at", read_only=True)
    resolutionNotes = serializers.CharField(
        source="resolution_notes",
        required=False,
        allow_blank=True,
    )
    holdReason = serializers.CharField(
        source="hold_reason",
        required=False,
        allow_blank=True,
    )
    delayReason = serializers.CharField(
        source="delay_reason",
        required=False,
        allow_blank=True,
    )
    resolvedAt = serializers.DateTimeField(source="resolved_at", read_only=True)
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=5000,
        write_only=True,
    )
    history = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = (
            "id",
            "ticketId",
            "subject",
            "description",
            "employee",
            "date",
            "createdAt",
            "updatedAt",
            "category",
            "categoryGroup",
            "impact",
            "affectedService",
            "contactMethod",
            "priority",
            "status",
            "assignedTo",
            "assignedTeam",
            "assignedTeamId",
            "assignedMember",
            "assignedMemberId",
            "assignedAt",
            "resolutionNotes",
            "holdReason",
            "delayReason",
            "resolvedAt",
            "comment",
            "history",
        )
        read_only_fields = ("id", "ticketId", "employee", "date", "createdAt")

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get("request")
        if request and not is_service_staff(request.user):
            for name in (
                "status",
                "assignedTo",
                "assignedTeamId",
                "assignedMemberId",
                "resolutionNotes",
                "holdReason",
                "delayReason",
                "comment",
            ):
                fields[name].read_only = True
        return fields

    def get_employee(self, ticket):
        return ticket.owner.get_full_name().strip() or ticket.owner.get_username()

    def get_date(self, ticket):
        return ticket.created_at.date().isoformat()

    def get_assignedTeam(self, ticket):
        if not ticket.assigned_team_id:
            return None
        return {
            "id": ticket.assigned_team_id,
            "name": ticket.assigned_team.name,
            "slug": ticket.assigned_team.slug,
        }

    def get_assignedMember(self, ticket):
        if not ticket.assigned_member_id:
            return None
        return {
            "id": ticket.assigned_member_id,
            "name": (
                ticket.assigned_member.get_full_name().strip()
                or ticket.assigned_member.get_username()
            ),
            "email": ticket.assigned_member.email,
        }

    def get_history(self, ticket):
        activities = ticket.activities.all()
        return [
            {
                "id": activity.pk,
                "kind": activity.kind,
                "previousStatus": activity.previous_status,
                "newStatus": activity.new_status,
                "message": activity.message,
                "actor": (
                    activity.actor.get_full_name().strip()
                    or activity.actor.get_username()
                    if activity.actor_id
                    else "System"
                ),
                "createdAt": activity.created_at.isoformat(),
            }
            for activity in activities
        ]

    def validate_subject(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("A ticket subject is required.")
        return value

    def validate_description(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("A ticket description is required.")
        return value

    def validate_category(self, value):
        return value.strip() or "Other"

    def validate(self, attrs):
        request = self.context.get("request")
        if request and not is_service_staff(request.user):
            protected = {
                "status",
                "assignedTo",
                "assignedTeamId",
                "assignedMemberId",
                "resolutionNotes",
                "holdReason",
                "delayReason",
                "comment",
            }.intersection(self.initial_data)
            if protected:
                raise serializers.ValidationError({
                    "detail": (
                        "Only Admin and authorized Management accounts can "
                        "assign tickets, add updates, or change status."
                    )
                })

        if request and is_management(request.user):
            allowed_team_ids = set(management_team_ids(request.user))
            team = attrs.get(
                "assigned_team",
                getattr(self.instance, "assigned_team", None),
            )
            member = attrs.get(
                "assigned_member",
                getattr(self.instance, "assigned_member", None),
            )
            if "assigned_team" in attrs and (
                team is None or team.pk not in allowed_team_ids
            ):
                raise serializers.ValidationError({
                    "assignedTeamId": "You can only assign tickets to your teams."
                })
        else:
            team = attrs.get(
                "assigned_team",
                getattr(self.instance, "assigned_team", None),
            )
            member = attrs.get(
                "assigned_member",
                getattr(self.instance, "assigned_member", None),
            )
        if member and (
            team is None or not team.members.filter(pk=member.pk).exists()
        ):
            raise serializers.ValidationError({
                "assignedMemberId": "Choose a member of the assigned team."
            })

        status_value = attrs.get(
            "status",
            getattr(self.instance, "status", Ticket.Status.OPEN),
        )
        hold_reason = attrs.get(
            "hold_reason",
            getattr(self.instance, "hold_reason", ""),
        )
        if status_value == Ticket.Status.ON_HOLD and not hold_reason.strip():
            raise serializers.ValidationError({
                "holdReason": "Add a reason before putting a ticket on hold."
            })
        return attrs

    def create(self, validated_data):
        validated_data.pop("comment", None)
        category = validated_data.get("category") or "Other"
        validated_data["category"] = category
        validated_data.setdefault("category_group", get_category_group(category))
        if "assigned_team" not in validated_data:
            team = get_team_for_category(category)
            if team:
                validated_data["assigned_team"] = team
        ticket = Ticket.objects.create(**validated_data)
        ticket.ticket_id = f"TKT-{ticket.pk:06d}"
        if ticket.assigned_team_id or ticket.assigned_member_id:
            ticket.assigned_at = ticket.created_at
        ticket.save(update_fields=["ticket_id", "assigned_at"])
        return ticket

    def update(self, instance, validated_data):
        validated_data.pop("comment", None)
        new_status = validated_data.get("status", instance.status)
        if new_status in {Ticket.Status.RESOLVED, Ticket.Status.CLOSED}:
            if not instance.resolved_at:
                validated_data["resolved_at"] = timezone.now()
        else:
            validated_data["resolved_at"] = None

        if "assigned_member" in validated_data:
            member = validated_data["assigned_member"]
            if member:
                validated_data["assigned_to"] = (
                    member.get_full_name().strip() or member.get_username()
                )
            elif instance.assigned_member_id:
                validated_data["assigned_to"] = "Unassigned"
        if (
            validated_data.get("assigned_team", instance.assigned_team)
            or validated_data.get("assigned_member", instance.assigned_member)
        ) and not instance.assigned_at:
            validated_data["assigned_at"] = timezone.now()
        return super().update(instance, validated_data)
