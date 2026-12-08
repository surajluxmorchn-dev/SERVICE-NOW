from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Sidebar.MainSidebar.Reports.services import (
    individual_performance,
    organizational_overview,
    report_tickets,
    scoped_team_data,
    serialize_ticket_analytics,
    summarize_tickets,
)
from apps.Sidebar.models import ManagementTeam
from apps.common.api.responses import api_response
from apps.common.permissions import is_admin, is_management, management_team_ids

User = get_user_model()


class RoleReportView(APIView):
    permission_classes = [IsAuthenticated]
    required_role = ""
    report_type = "overview"

    def get(self, request):
        permitted = is_admin(request.user) if self.required_role == "admin" else is_management(request.user)
        if not permitted:
            return api_response(
                success=False,
                message=f"This report is available to {self.required_role.title()} accounts only.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        team_ids = None if self.required_role == "admin" else management_team_ids(request.user)
        tickets = report_tickets(request, team_ids=team_ids)
        if self.report_type == "tickets":
            paginator = PageNumberPagination()
            page = paginator.paginate_queryset(tickets, request)
            return api_response(data={
                "count": paginator.page.paginator.count,
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "results": [
                    serialize_ticket_analytics(ticket)
                    for ticket in page
                ],
            })

        if self.report_type == "overview" and self.required_role == "admin":
            return api_response(data=organizational_overview(request, tickets))

        if self.report_type == "overview":
            metrics = summarize_tickets(tickets)
            scoped = scoped_team_data(team_ids, tickets)
            return api_response(data={
                **metrics,
                **scoped,
                "slaMessage": "SLA targets are not configured; overdue counts use ticket status.",
            })

        if self.report_type == "teams":
            if self.required_role == "admin":
                overview = organizational_overview(request, tickets)
                return api_response(data={
                    "teams": overview["teams"],
                    "individuals": overview["individuals"],
                    "slaMessage": overview["slaMessage"],
                })
            return api_response(data={
                **scoped_team_data(team_ids, tickets),
                "slaMessage": "SLA targets are not configured; overdue counts use ticket status.",
            })

        if self.report_type == "individuals":
            users = list(
                User.objects.filter(
                    is_active=True,
                    profile__role="management",
                    management_teams__in=team_ids,
                )
                .distinct()
                .prefetch_related("management_teams")
                .order_by("last_name", "first_name")
            )
            return api_response(data={
                "individuals": individual_performance(users, tickets),
                "slaMessage": "SLA targets are not configured; overdue counts use ticket status.",
            })

        return api_response(data=summarize_tickets(tickets))


class AdminReportView(RoleReportView):
    required_role = "admin"


class ManagementReportView(RoleReportView):
    required_role = "management"


class AdminTicketReportView(AdminReportView):
    report_type = "tickets"


class AdminTeamReportView(AdminReportView):
    report_type = "teams"


class ManagementTicketReportView(ManagementReportView):
    report_type = "tickets"


class ManagementTeamReportView(ManagementReportView):
    report_type = "teams"


class ManagementIndividualReportView(ManagementReportView):
    report_type = "individuals"
