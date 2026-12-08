from django.urls import path

from apps.Sidebar.MainSidebar.Reports.views import (
    AdminReportView,
    AdminTeamReportView,
    AdminTicketReportView,
    ManagementIndividualReportView,
    ManagementReportView,
    ManagementTeamReportView,
    ManagementTicketReportView,
)

urlpatterns = [
    path("reports/", AdminReportView.as_view(), name="legacy-admin-reports-overview"),
    path("reports/tickets/", AdminTicketReportView.as_view(), name="legacy-admin-ticket-reports"),
    path("reports/team/", AdminTeamReportView.as_view(), name="legacy-admin-team-reports"),
    path("admin-reports/overview/", AdminReportView.as_view(), name="admin-reports-overview"),
    path("admin-reports/tickets/", AdminTicketReportView.as_view(), name="admin-ticket-reports"),
    path("admin-reports/teams/", AdminTeamReportView.as_view(), name="admin-team-reports"),
    path(
        "management-reports/overview/",
        ManagementReportView.as_view(),
        name="management-report-overview",
    ),
    path(
        "management-reports/tickets/",
        ManagementTicketReportView.as_view(),
        name="management-ticket-reports",
    ),
    path(
        "management-reports/teams/",
        ManagementTeamReportView.as_view(),
        name="management-team-reports",
    ),
    path(
        "management-reports/individuals/",
        ManagementIndividualReportView.as_view(),
        name="management-individual-reports",
    ),
]
