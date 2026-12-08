from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from apps.Auth.models import UserProfile
from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle
from apps.Sidebar.models import Ticket

User = get_user_model()


class DemoDataSeedCommandTests(TestCase):
    def test_seed_is_repeatable_and_demo_accounts_cannot_sign_in(self):
        call_command("seed_demo_data", stdout=StringIO())
        ticket_count = Ticket.objects.count()
        article_count = KnowledgeArticle.objects.count()
        demo_users = User.objects.filter(username__startswith="demo-")

        self.assertGreater(ticket_count, 0)
        self.assertGreater(article_count, 0)
        self.assertEqual(
            demo_users.count(),
            Ticket.objects.filter(owner__username__startswith="demo-")
            .values("owner_id")
            .distinct()
            .count(),
        )
        self.assertTrue(all(not user.has_usable_password() for user in demo_users))
        self.assertFalse(demo_users.filter(is_active=True).exists())
        self.assertTrue(Ticket.objects.filter(status=Ticket.Status.PENDING).exists())

        call_command("seed_demo_data", stdout=StringIO())
        self.assertEqual(Ticket.objects.count(), ticket_count)
        self.assertEqual(KnowledgeArticle.objects.count(), article_count)
        self.assertEqual(
            User.objects.filter(username__startswith="demo-").count(),
            Ticket.objects.filter(owner__username__startswith="demo-")
            .values("owner_id")
            .distinct()
            .count(),
        )

    def test_seed_adds_filter_coverage_to_active_employees_idempotently(self):
        employee = User.objects.create_user(
            username="employee@example.com",
            email="employee@example.com",
            password="Employee!Strong123",
            first_name="Sample",
            last_name="Employee",
        )
        UserProfile.objects.create(user=employee)

        call_command("seed_demo_data", stdout=StringIO())
        employee_tickets = Ticket.objects.filter(owner=employee)

        self.assertEqual(employee_tickets.count(), len(Ticket.Status.values))
        self.assertEqual(
            set(employee_tickets.values_list("status", flat=True)),
            set(Ticket.Status.values),
        )
        self.assertEqual(
            set(employee_tickets.values_list("priority", flat=True)),
            set(Ticket.Priority.values),
        )
        self.assertTrue(
            employee_tickets.filter(assigned_to=employee.get_full_name()).exists()
        )
        self.assertTrue(
            employee_tickets.filter(assigned_to="Unassigned").exists()
        )

        call_command("seed_demo_data", stdout=StringIO())
        self.assertEqual(employee_tickets.count(), len(Ticket.Status.values))



class ManagementActivityEndpointTests(TestCase):
    def test_only_service_staff_can_create_and_read_activity(self):
        admin = User.objects.create_superuser(
            username="admin@example.com",
            email="admin@example.com",
            password="Admin!Strong123",
        )
        employee = User.objects.create_user(
            username="employee@example.com",
            email="employee@example.com",
            password="Employee!Strong123",
        )
        client = APIClient()

        client.force_authenticate(user=employee)
        denied = client.post(
            "/api/v1/activities/",
            {"action": "opened a report", "icon": "report"},
            format="json",
        )
        self.assertEqual(denied.status_code, 403)

        client.force_authenticate(user=admin)
        created = client.post(
            "/api/v1/activities/",
            {"action": "opened a report", "icon": "report"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["data"]["actor"], "admin@example.com")
        listed = client.get("/api/v1/activities/")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.data["data"]), 1)


class SharedRoleAccessTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="admin@example.com",
            email="admin@example.com",
            password="Admin!Strong123",
        )
        self.management = User.objects.create_user(
            username="management@example.com",
            email="management@example.com",
            password="Management!Strong123",
        )
        UserProfile.objects.create(
            user=self.management,
            role=UserProfile.Role.MANAGEMENT,
        )
        self.employee = User.objects.create_user(
            username="employee@example.com",
            email="employee@example.com",
            password="Employee!Strong123",
        )
        UserProfile.objects.create(user=self.employee)
        KnowledgeArticle.objects.create(
            slug="role-access-check",
            title="Role access check",
            summary="Published demo article.",
            category="Getting Started",
            content=[],
        )
        self.client = APIClient()

    def test_all_roles_can_read_knowledge_articles(self):
        for user in (self.admin, self.management, self.employee):
            with self.subTest(role=user.username):
                self.client.force_authenticate(user=user)
                response = self.client.get("/api/v1/knowledge/")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["data"]["count"], 1)

    def test_only_admin_and_management_can_create_knowledge_articles(self):
        article_data = {
            "title": "Keyboard troubleshooting",
            "summary": "Resolve common keyboard issues.",
            "category": "Hardware",
            "tags": ["keyboard", "hardware"],
            "prerequisites": ["Check the device connection."],
            "content": ["Reconnect the keyboard.", "Test another port."],
        }

        for user in (self.admin, self.management):
            with self.subTest(role=user.username):
                self.client.force_authenticate(user=user)
                response = self.client.post(
                    "/api/v1/knowledge/",
                    article_data,
                    format="json",
                )
                self.assertEqual(response.status_code, 201, response.data)
                self.assertTrue(response.data["data"]["slug"].startswith("keyboard-troubleshooting"))
                self.assertEqual(response.data["data"]["category"], "Hardware")

        self.client.force_authenticate(user=self.employee)
        denied = self.client.post(
            "/api/v1/knowledge/",
            article_data,
            format="json",
        )
        self.assertEqual(denied.status_code, 403)

    def test_each_role_can_open_its_dashboard(self):
        dashboards = (
            (self.admin, "/api/v1/dashboard/admin/"),
            (self.management, "/api/v1/dashboard/management/"),
            (self.employee, "/api/v1/dashboard/employee/"),
        )
        for user, path in dashboards:
            with self.subTest(path=path):
                self.client.force_authenticate(user=user)
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)

    def test_management_dashboard_reports_employee_account_counts(self):
        inactive_employee = User.objects.create_user(
            username="inactive.employee@example.com",
            email="inactive.employee@example.com",
            password="Employee!Strong123",
            is_active=False,
        )
        UserProfile.objects.create(user=inactive_employee)
        self.client.force_authenticate(user=self.management)

        response = self.client.get("/api/v1/dashboard/management/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["teamMembers"], 2)
        self.assertEqual(response.data["data"]["activeAgents"], 1)
        self.assertEqual(response.data["data"]["inactiveAgents"], 1)

    def test_management_team_report_is_scoped_to_assigned_teams(self):
        inactive_employee = User.objects.create_user(
            username="inactive.report.employee@example.com",
            email="inactive.report.employee@example.com",
            password="Employee!Strong123",
            is_active=False,
        )
        UserProfile.objects.create(user=inactive_employee)
        self.client.force_authenticate(user=self.management)

        response = self.client.get("/api/v1/management-reports/teams/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["teams"], [])
        self.assertEqual(response.data["data"]["individuals"], [])

    def test_admin_and_management_reports_are_role_separated(self):
        self.client.force_authenticate(user=self.admin)
        admin_report = self.client.get("/api/v1/admin-reports/overview/")
        self.assertEqual(admin_report.status_code, 200)
        self.assertEqual(
            self.client.get("/api/v1/management-reports/overview/").status_code,
            403,
        )

        self.client.force_authenticate(user=self.management)
        management_report = self.client.get("/api/v1/management-reports/overview/")
        self.assertEqual(management_report.status_code, 200)
        self.assertEqual(
            self.client.get("/api/v1/admin-reports/overview/").status_code,
            403,
        )

        self.client.force_authenticate(user=self.employee)
        self.assertEqual(
            self.client.get("/api/v1/admin-reports/overview/").status_code,
            403,
        )
        self.assertEqual(
            self.client.get("/api/v1/management-reports/overview/").status_code,
            403,
        )
