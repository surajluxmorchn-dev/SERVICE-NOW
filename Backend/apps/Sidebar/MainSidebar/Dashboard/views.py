"""Shared role-aware dashboard aggregation."""

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle
from apps.Sidebar.MainSidebar.Tickets.serializers import TicketSerializer
from apps.Sidebar.models import Ticket
from apps.common.api.responses import api_response
from apps.common.utils import employee_accounts, user_role

User = get_user_model()


class RoleDashboardView(APIView):
    permission_classes = [IsAuthenticated]
    required_role = None

    def get(self, request):
        role = user_role(request.user)
        if role != self.required_role:
            return api_response(
                success=False,
                message="You do not have access to this dashboard.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        tickets = Ticket.objects.select_related("owner")
        if role == "employee":
            tickets = tickets.filter(owner=request.user)

        counts = tickets.aggregate(
            total=Count("id"),
            open=Count("id", filter=Q(status="Open")),
            in_progress=Count("id", filter=Q(status="In Progress")),
            resolved=Count("id", filter=Q(status="Resolved")),
            overdue=Count("id", filter=Q(status="Overdue")),
        )
        data = {
            "role": role,
            "tickets": counts,
            "knowledgeArticles": KnowledgeArticle.objects.filter(is_published=True).count(),
            "recentTickets": TicketSerializer(
                tickets.order_by("-created_at")[:5],
                many=True,
                context={"request": request},
            ).data,
        }
        if role == "management":
            team_members = employee_accounts()
            data.update(
                team_members.aggregate(
                    teamMembers=Count("id"),
                    activeAgents=Count("id", filter=Q(is_active=True)),
                    inactiveAgents=Count("id", filter=Q(is_active=False)),
                )
            )
        elif role == "admin":
            data["users"] = User.objects.filter(is_active=True).count()
            data["roles"] = {
                "admin": User.objects.filter(is_active=True, is_superuser=True).count(),
                "management": User.objects.filter(
                    is_active=True,
                    profile__role="management",
                    is_superuser=False,
                ).count(),
                "employee": User.objects.filter(
                    is_active=True,
                    profile__role="employee",
                    is_superuser=False,
                ).count(),
            }
        return api_response(data=data)
