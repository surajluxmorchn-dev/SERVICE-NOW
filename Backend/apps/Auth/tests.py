"""Focused tests for account, recovery, and access-control flows."""

import re
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.db import IntegrityError
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.Auth.models import (
    AccessRequest,
    AuthSessionToken,
    LoginHistory,
    PasswordResetChallenge,
    SecuritySession,
    UserProfile,
)
from apps.Sidebar.models import ManagementTeam, Ticket, TicketActivity, TicketNotification

User = get_user_model()


class AccountFlowTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def signup(
        self,
        *,
        role="employee",
        email="new.user@example.com",
        employee_id="LUX-SD-CHN-001",
    ):
        data = {
            "firstName": "New",
            "lastName": "User",
            "email": email,
            "password": "Strong!Pass123",
            "confirmPassword": "Strong!Pass123",
            "role": role,
        }
        if employee_id is not None:
            data["employeeId"] = employee_id
        return self.client.post("/api/v1/auth/sign-up/", data, format="json")

    def test_privileged_signup_creates_employee_access_until_admin_promotes(self):
        response = self.signup(role="admin", employee_id=None)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["data"]["requestedRole"], "admin")
        self.assertEqual(response.data["data"]["assignedRole"], "employee")
        profile = UserProfile.objects.get(user__email="new.user@example.com")
        self.assertEqual(profile.role, UserProfile.Role.EMPLOYEE)
        self.assertEqual(profile.requested_role, UserProfile.Role.ADMIN)
        self.assertIsNone(profile.employee_id)

        denied = self.client.post(
            "/api/v1/auth/sign-in/",
            {
                "email": "new.user@example.com",
                "password": "Strong!Pass123",
                "role": "admin",
            },
            format="json",
        )
        self.assertEqual(denied.status_code, 400)

        accepted = self.client.post(
            "/api/v1/auth/sign-in/",
            {
                "email": "New.User@Example.com",
                "password": "Strong!Pass123",
                "role": "employee",
            },
            format="json",
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertIn("token", accepted.data["data"])

    def test_employee_signup_requires_a_valid_employee_id(self):
        missing_id = self.signup(employee_id=None)
        self.assertEqual(missing_id.status_code, 400)
        self.assertIn("employeeId", missing_id.data["errors"])

        invalid_id = self.signup(
            email="invalid.id@example.com",
            employee_id="NOT-AN-EMPLOYEE-ID",
        )
        self.assertEqual(invalid_id.status_code, 400)
        self.assertIn("employeeId", invalid_id.data["errors"])

    def test_management_signup_does_not_require_or_store_employee_id(self):
        response = self.signup(
            role="management",
            email="manager@example.com",
            employee_id=None,
        )

        self.assertEqual(response.status_code, 201)
        profile = UserProfile.objects.get(user__email="manager@example.com")
        self.assertIsNone(profile.employee_id)
        self.assertEqual(profile.requested_role, UserProfile.Role.MANAGEMENT)

    def test_duplicate_email_and_weak_password_are_rejected(self):
        self.assertEqual(self.signup(email="New.User@Example.com").status_code, 201)
        user = User.objects.get(username="new.user@example.com")
        self.assertEqual(user.email, "new.user@example.com")
        duplicate = self.signup(email="NEW.USER@example.com")
        self.assertEqual(duplicate.status_code, 400)

        weak_password = self.client.post(
            "/api/v1/auth/sign-up/",
            {
                "firstName": "Another",
                "lastName": "User",
                "email": "another.user@example.com",
                "password": "weakpass",
                "confirmPassword": "weakpass",
                "role": "employee",
                "employeeId": "LUX-SD-CHN-002",
            },
            format="json",
        )
        self.assertEqual(weak_password.status_code, 400)

    def test_signup_allows_passwords_similar_to_name_or_email_for_every_role(self):
        cases = [
            {
                "firstName": "Sara",
                "lastName": "Lee",
                "email": "sara.lee@example.com",
                "password": "Sara!Pass123",
                "employeeId": "LUX-QA-CHN-002",
                "role": "employee",
            },
            {
                "firstName": "Team",
                "lastName": "Lead",
                "email": "team.lead@example.com",
                "password": "Team.Lead!123",
                "role": "management",
            },
            {
                "firstName": "Admin",
                "lastName": "User",
                "email": "admin.user@example.com",
                "password": "Admin!User1234",
                "role": "admin",
            },
        ]

        for case in cases:
            with self.subTest(role=case["role"]):
                response = self.client.post(
                    "/api/v1/auth/sign-up/",
                    {
                        **case,
                        "confirmPassword": case["password"],
                    },
                    format="json",
                )
                self.assertEqual(response.status_code, 201, response.data)

    def test_database_failure_does_not_leave_partial_account(self):
        with self.assertLogs("apps.Auth.Signup.views", level="ERROR"):
            with patch(
                "apps.Auth.serializers.UserProfile.objects.create",
                side_effect=IntegrityError("simulated profile insert failure"),
            ):
                response = self.signup()

        self.assertEqual(response.status_code, 503)
        self.assertIn("database connection and migrations", response.data["message"])
        self.assertFalse(User.objects.filter(email="new.user@example.com").exists())

    def test_only_admin_can_promote_a_registered_account(self):
        self.signup(role="management")
        admin = User.objects.create_superuser(
            username="bootstrap-admin",
            email="admin@example.com",
            password="Admin!Strong123",
        )
        for identifier in ("ADMIN@example.com", "bootstrap-admin"):
            with self.subTest(identifier=identifier):
                admin_sign_in = self.client.post(
                    "/api/v1/auth/sign-in/",
                    {
                        "email": identifier,
                        "password": "Admin!Strong123",
                        "role": "admin",
                    },
                    format="json",
                )
                self.assertEqual(admin_sign_in.status_code, 200)

        target = User.objects.get(email="new.user@example.com")
        employee = User.objects.create_user(
            username="employee@example.com",
            email="employee@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(user=employee)
        self.client.force_authenticate(user=employee)
        denied = self.client.patch(
            f"/api/v1/auth/users/{target.pk}/role/",
            {"role": "admin"},
            format="json",
        )
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(self.client.get("/api/v1/auth/users/").status_code, 403)

        self.client.force_authenticate(user=admin)

        response = self.client.patch(
            f"/api/v1/auth/users/{target.pk}/role/",
            {"role": "management"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        target.profile.refresh_from_db()
        self.assertEqual(target.profile.role, UserProfile.Role.MANAGEMENT)
        self.assertEqual(target.profile.requested_role, "")

        directory = self.client.get("/api/v1/auth/users/")
        self.assertEqual(directory.status_code, 200)
        account = next(
            item for item in directory.data["data"]["results"]
            if item["id"] == target.pk
        )
        self.assertEqual(account["role"], UserProfile.Role.MANAGEMENT)
        self.assertFalse(account["isSuperuser"])

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_email_otp_authorizes_a_single_password_reset(self):
        self.signup()
        response = self.client.post(
            "/api/v1/auth/forgot-password/",
            {"email": "new.user@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, 202)
        self.assertEqual(len(mail.outbox), 1)
        code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)

        verification = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"email": "new.user@example.com", "code": code},
            format="json",
        )
        self.assertEqual(verification.status_code, 200)
        replay = self.client.post(
            "/api/v1/auth/otp/verify/",
            {"email": "new.user@example.com", "code": code},
            format="json",
        )
        self.assertEqual(replay.status_code, 400)
        reset = self.client.post(
            "/api/v1/auth/forgot-password/reset/",
            {
                "email": "new.user@example.com",
                "recoveryToken": verification.data["data"]["recoveryToken"],
                "password": "New!SecurePass456",
                "confirmPassword": "New!SecurePass456",
            },
            format="json",
        )
        self.assertEqual(reset.status_code, 200)
        user = User.objects.get(email="new.user@example.com")
        self.assertTrue(user.check_password("New!SecurePass456"))
        self.assertTrue(
            PasswordResetChallenge.objects.filter(user=user, is_used=True).exists()
        )


class SecurityFeatureTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="security.user@example.com",
            email="security.user@example.com",
            password="Strong!Pass123",
        )
        self.client = APIClient()

    def authenticate(self):
        token = AuthSessionToken.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        return token

    def test_password_change_validates_current_password_and_revokes_all_sessions(self):
        token = self.authenticate()
        AuthSessionToken.objects.create(user=self.user)
        endpoint = "/api/v1/auth/security/change-password/"

        rejected = self.client.post(
            endpoint,
            {
                "currentPassword": "Wrong!Pass123",
                "newPassword": "Another!SecurePass456",
                "confirmPassword": "Another!SecurePass456",
            },
            format="json",
        )
        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(AuthSessionToken.objects.filter(user=self.user).count(), 2)

        changed = self.client.post(
            endpoint,
            {
                "currentPassword": "Strong!Pass123",
                "newPassword": "Another!SecurePass456",
                "confirmPassword": "Another!SecurePass456",
            },
            format="json",
        )
        self.assertEqual(changed.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Another!SecurePass456"))
        self.assertFalse(AuthSessionToken.objects.filter(user=self.user).exists())

    def test_session_can_be_reviewed_and_revoked(self):
        token = self.authenticate()

        response = self.client.get(
            "/api/v1/auth/security/sessions/current/",
            HTTP_USER_AGENT="Security feature test browser",
        )
        self.assertEqual(response.status_code, 200)
        session = response.data["data"]["sessions"][0]
        self.assertEqual(session["userAgent"], "Security feature test browser")
        self.assertEqual(SecuritySession.objects.get(token=token).user, self.user)

        revoked = self.client.delete("/api/v1/auth/security/sessions/current/")
        self.assertEqual(revoked.status_code, 200)
        self.assertFalse(AuthSessionToken.objects.filter(pk=token.pk).exists())
        self.assertFalse(SecuritySession.objects.filter(user=self.user).exists())

    def test_signin_issues_independent_tokens_and_signout_only_revokes_one(self):
        credentials = {
            "email": self.user.email,
            "password": "Strong!Pass123",
            "role": "employee",
        }
        first_login = self.client.post(
            "/api/v1/auth/sign-in/",
            credentials,
            format="json",
        )
        second_login = self.client.post(
            "/api/v1/auth/sign-in/",
            credentials,
            format="json",
        )
        self.assertEqual(first_login.status_code, 200)
        self.assertEqual(second_login.status_code, 200)

        first_token = first_login.data["data"]["token"]
        second_token = second_login.data["data"]["token"]
        self.assertNotEqual(first_token, second_token)

        first_tab = APIClient()
        second_tab = APIClient()
        first_tab.credentials(HTTP_AUTHORIZATION=f"Token {first_token}")
        second_tab.credentials(HTTP_AUTHORIZATION=f"Token {second_token}")

        signed_out = first_tab.post("/api/v1/auth/sign-out/")
        self.assertEqual(signed_out.status_code, 200)
        self.assertEqual(first_tab.get("/api/v1/auth/me/").status_code, 401)
        self.assertEqual(second_tab.get("/api/v1/auth/me/").status_code, 200)

    def test_login_history_records_success_and_known_account_failure(self):
        failed = self.client.post(
            "/api/v1/auth/sign-in/",
            {"email": self.user.email, "password": "Wrong!Pass123", "role": "employee"},
            format="json",
            HTTP_USER_AGENT="Security feature test browser",
        )
        self.assertEqual(failed.status_code, 400)

        signed_in = self.client.post(
            "/api/v1/auth/sign-in/",
            {"email": self.user.email, "password": "Strong!Pass123", "role": "employee"},
            format="json",
            HTTP_USER_AGENT="Security feature test browser",
        )
        self.assertEqual(signed_in.status_code, 200)
        token = signed_in.data["data"]["token"]

        history = self.client.get(
            "/api/v1/auth/security/login-history/",
            HTTP_AUTHORIZATION=f"Token {token}",
        )
        self.assertEqual(history.status_code, 200)
        self.assertEqual(
            [event["successful"] for event in history.data["data"]["events"]],
            [True, False],
        )
        self.assertEqual(LoginHistory.objects.filter(user=self.user).count(), 2)


class TicketAccessTests(TestCase):
    def setUp(self):
        cache.clear()
        self.owner = User.objects.create_user(
            username="owner@example.com",
            email="owner@example.com",
            password="Strong!Pass123",
            first_name="Owner",
            last_name="User",
        )
        self.other = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(user=self.owner, employee_id="LUX-SD-CHN-101")
        UserProfile.objects.create(user=self.other, employee_id="LUX-SD-CHN-102")
        self.ticket = Ticket.objects.create(
            owner=self.owner,
            ticket_id="TKT-000101",
            subject="Private issue",
            category="Authentication",
        )
        self.client = APIClient()

    def test_employee_only_lists_and_reads_their_own_tickets(self):
        self.client.force_authenticate(user=self.other)

        response = self.client.get("/api/v1/tickets/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["count"], 0)

        detail = self.client.get(f"/api/v1/tickets/{self.ticket.ticket_id}/")
        self.assertEqual(detail.status_code, 404)

    def test_admin_and_management_can_list_tickets_across_owners(self):
        admin = User.objects.create_superuser(
            username="admin@example.com",
            email="admin@example.com",
            password="Admin!Strong123",
        )
        management = User.objects.create_user(
            username="management@example.com",
            email="management@example.com",
            password="Management!Strong123",
        )
        UserProfile.objects.create(
            user=management,
            role=UserProfile.Role.MANAGEMENT,
        )
        from apps.Sidebar.models import ManagementTeam

        team = ManagementTeam.objects.get(slug="account-access")
        team.members.add(management)
        self.ticket.assigned_team = team
        self.ticket.save(update_fields=["assigned_team"])

        for user in (admin, management):
            with self.subTest(role=user.username):
                self.client.force_authenticate(user=user)
                response = self.client.get("/api/v1/tickets/")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["data"]["count"], 1)

    def test_employee_cannot_change_ticket_status(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.patch(
            f"/api/v1/tickets/{self.ticket.ticket_id}/",
            {"status": "Resolved"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.status, Ticket.Status.OPEN)

    def test_employee_can_create_ticket_with_server_controlled_status(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            "/api/v1/tickets/",
            {
                "subject": "New request",
                "category": "Hardware",
                "description": "Need a replacement keyboard.",
                "priority": Ticket.Priority.CRITICAL,
                "impact": "Several users",
                "affectedService": "Laptop",
                "contactMethod": "Phone",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["data"]["status"], Ticket.Status.OPEN)
        self.assertTrue(response.data["data"]["ticketId"].startswith("TKT-"))
        self.assertTrue(response.data["data"]["createdAt"])
        self.assertEqual(response.data["data"]["priority"], Ticket.Priority.CRITICAL)
        self.assertEqual(response.data["data"]["impact"], "Several users")
        self.assertEqual(response.data["data"]["affectedService"], "Laptop")
        self.assertEqual(response.data["data"]["contactMethod"], "Phone")

    def test_employee_can_create_ticket_when_category_is_blank_or_missing(self):
        self.client.force_authenticate(user=self.owner)

        for payload in (
            {
                "subject": "Laptop",
                "description": "Keyboard keys are not working properly.",
                "category": "Hardware",
                "priority": "Medium",
                "impact": "One person",
                "affectedService": "",
                "contactMethod": "Email",
            },
            {
                "subject": "Laptop",
                "description": "Keyboard keys are not working properly.",
                "category": "",
            },
            {"subject": "Laptop", "description": "Keyboard keys are not working properly."},
        ):
            with self.subTest(payload=payload):
                response = self.client.post(
                    "/api/v1/tickets/",
                    payload,
                    format="json",
                )
                self.assertEqual(response.status_code, 201, response.data)
                self.assertEqual(
                    response.data["data"]["category"],
                    payload.get("category") or "Other",
                )

    def test_employee_ticket_requires_subject_and_description(self):
        self.client.force_authenticate(user=self.owner)

        for payload, field in (
            ({"description": "Keyboard issue"}, "subject"),
            ({"subject": "Laptop", "description": ""}, "description"),
        ):
            with self.subTest(field=field):
                response = self.client.post(
                    "/api/v1/tickets/",
                    payload,
                    format="json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.data["errors"])

    def test_employee_role_cannot_be_changed_in_profile_or_view_reports(self):
        self.client.force_authenticate(user=self.owner)

        profile = self.client.patch(
            "/api/v1/profile/",
            {"role": "admin"},
            format="json",
        )
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data["data"]["role"], "employee")

        reports = self.client.get("/api/v1/reports/")
        self.assertEqual(reports.status_code, 403)

    def test_profile_validates_mobile_numbers_and_returns_updated_date(self):
        self.client.force_authenticate(user=self.owner)

        for phone in ("5123456789", "912345678", "12345678901"):
            with self.subTest(phone=phone):
                response = self.client.patch(
                    "/api/v1/profile/",
                    {"phone": phone},
                    format="json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn("phone", response.data["errors"])

        response = self.client.patch(
            "/api/v1/profile/",
            {"phone": "9876543210"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["phone"], "9876543210")
        self.assertRegex(response.data["data"]["updatedDate"], r"^\d{4}-\d{2}-\d{2}$")

    def test_profile_requires_name_and_email_but_not_optional_fields(self):
        self.client.force_authenticate(user=self.owner)

        optional_fields = self.client.patch(
            "/api/v1/profile/",
            {"firstName": "Owner", "lastName": "", "jobTitle": ""},
            format="json",
        )
        self.assertEqual(optional_fields.status_code, 200, optional_fields.data)
        self.assertEqual(optional_fields.data["data"]["jobTitle"], "")

        missing_name = self.client.patch(
            "/api/v1/profile/",
            {"firstName": " ", "lastName": " "},
            format="json",
        )
        self.assertEqual(missing_name.status_code, 400)
        self.assertIn("firstName", missing_name.data["errors"])

        self.owner.email = ""
        self.owner.save(update_fields=["email"])
        missing_email = self.client.patch(
            "/api/v1/profile/",
            {"firstName": "Owner", "lastName": "User"},
            format="json",
        )
        self.assertEqual(missing_email.status_code, 400)
        self.assertIn("email", missing_email.data["errors"])

    def test_profile_settings_and_dashboard_are_role_scoped(self):
        self.client.force_authenticate(user=self.owner)

        settings_response = self.client.patch(
            "/api/v1/settings/",
            {"timeFormat": "24-hour", "ticketsPerPage": 20},
            format="json",
        )
        self.assertEqual(settings_response.status_code, 200)
        self.assertEqual(settings_response.data["data"]["timeFormat"], "24-hour")
        self.assertEqual(settings_response.data["data"]["ticketsPerPage"], 20)

        dashboard = self.client.get("/api/v1/dashboard/employee/")
        self.assertEqual(dashboard.status_code, 200)
        self.assertEqual(dashboard.data["data"]["role"], "employee")
        forbidden_dashboard = self.client.get("/api/v1/dashboard/admin/")
        self.assertEqual(forbidden_dashboard.status_code, 403)

    def test_knowledge_articles_are_visible_and_view_count_increments(self):
        from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle

        KnowledgeArticle.objects.create(
            slug="account-access",
            title="Account access",
            summary="How to access your account.",
            category="Accounts & Access",
            tags=["account", "sign in"],
            content=["Use your work email to sign in."],
        )
        self.client.force_authenticate(user=self.owner)

        response = self.client.get("/api/v1/knowledge/account-access/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["views"], 1)


class ManagementAccessRequestTests(TestCase):
    def setUp(self):
        self.employee = User.objects.create_user(
            username="requester@example.com",
            email="requester@example.com",
            password="Strong!Pass123",
        )
        self.profile = UserProfile.objects.create(user=self.employee)
        self.admin = User.objects.create_superuser(
            username="reviewer@example.com",
            email="reviewer@example.com",
            password="Admin!Strong123",
        )
        self.team = ManagementTeam.objects.get(slug="hardware")
        self.client = APIClient()

    def test_request_is_persisted_and_admin_approval_assigns_teams(self):
        self.client.force_authenticate(user=self.employee)
        submitted = self.client.post(
            "/api/v1/auth/access-requests/",
            {"requestedRole": "management"},
            format="json",
        )
        self.assertEqual(submitted.status_code, 201)
        self.assertEqual(submitted.data["data"]["status"], AccessRequest.Status.PENDING)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.role, UserProfile.Role.EMPLOYEE)

        self.client.force_authenticate(user=self.admin)
        reviewed = self.client.post(
            f"/api/v1/auth/access-requests/{submitted.data['data']['id']}/review/",
            {"decision": "approved", "teamIds": [self.team.pk]},
            format="json",
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.data)
        self.assertEqual(reviewed.data["data"]["status"], AccessRequest.Status.APPROVED)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.role, UserProfile.Role.MANAGEMENT)
        self.assertEqual(
            list(self.employee.management_teams.values_list("pk", flat=True)),
            [self.team.pk],
        )

    def test_admin_can_reject_request_and_only_request_owner_sees_it(self):
        other = User.objects.create_user(
            username="other-requester@example.com",
            email="other-requester@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(user=other)
        request = AccessRequest.objects.create(user=self.employee)
        AccessRequest.objects.create(user=other)

        self.client.force_authenticate(user=self.employee)
        own_requests = self.client.get("/api/v1/auth/access-requests/")
        self.assertEqual(own_requests.status_code, 200)
        self.assertEqual(len(own_requests.data["data"]), 1)

        self.client.force_authenticate(user=self.admin)
        reviewed = self.client.post(
            f"/api/v1/auth/access-requests/{request.pk}/review/",
            {
                "decision": "rejected",
                "comment": "Please coordinate with your team lead.",
            },
            format="json",
        )
        self.assertEqual(reviewed.status_code, 200)
        self.assertEqual(reviewed.data["data"]["status"], AccessRequest.Status.REJECTED)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.role, UserProfile.Role.EMPLOYEE)
        self.assertEqual(self.profile.requested_role, "")


class ManagementTicketWorkflowTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="ticket-owner@example.com",
            email="ticket-owner@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(user=self.owner)
        self.manager = User.objects.create_user(
            username="team-manager@example.com",
            email="team-manager@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(
            user=self.manager,
            role=UserProfile.Role.MANAGEMENT,
        )
        self.other = User.objects.create_user(
            username="other-manager@example.com",
            email="other-manager@example.com",
            password="Strong!Pass123",
        )
        UserProfile.objects.create(
            user=self.other,
            role=UserProfile.Role.MANAGEMENT,
        )
        self.team = ManagementTeam.objects.get(slug="hardware")
        self.other_team = ManagementTeam.objects.get(slug="account-access")
        self.team.members.add(self.manager)
        self.ticket = Ticket.objects.create(
            owner=self.owner,
            ticket_id="TKT-000901",
            subject="Keyboard issue",
            description="The keyboard is not responding.",
            category="Hardware",
            assigned_team=self.team,
        )
        self.client = APIClient()

    def test_management_can_update_team_ticket_and_notify_owner(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(
            f"/api/v1/tickets/{self.ticket.ticket_id}/",
            {
                "status": Ticket.Status.RESOLVED,
                "resolutionNotes": "Replaced the keyboard.",
                "comment": "Replacement completed.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["data"]["history"][0]["kind"], "comment")
        self.assertTrue(
            TicketActivity.objects.filter(
                ticket=self.ticket,
                kind=TicketActivity.Kind.RESOLUTION,
            ).exists()
        )
        notification = TicketNotification.objects.get(recipient=self.owner)
        self.assertIn(self.ticket.ticket_id, notification.message)

        self.client.force_authenticate(user=self.other)
        self.assertEqual(
            self.client.get("/api/v1/tickets/notifications/").data["data"],
            [],
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/tickets/notifications/{notification.pk}/read/"
            ).status_code,
            404,
        )

        self.client.force_authenticate(user=self.owner)
        own_notifications = self.client.get("/api/v1/tickets/notifications/")
        self.assertEqual(len(own_notifications.data["data"]), 1)
        marked = self.client.post(
            f"/api/v1/tickets/notifications/{notification.pk}/read/"
        )
        self.assertEqual(marked.status_code, 200)
        self.assertTrue(marked.data["data"]["readAt"])

    def test_management_can_view_but_cannot_assign_tickets_outside_own_teams(self):
        self.client.force_authenticate(user=self.other)
        self.assertEqual(
            self.client.get("/api/v1/tickets/").data["data"]["count"],
            1,
        )
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(
            f"/api/v1/tickets/{self.ticket.ticket_id}/",
            {"assignedTeamId": self.other_team.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.assigned_team_id, self.team.pk)

    def test_admin_requires_member_to_belong_to_selected_team(self):
        admin = User.objects.create_superuser(
            username="workflow-admin@example.com",
            email="workflow-admin@example.com",
            password="Admin!Strong123",
        )
        self.client.force_authenticate(user=admin)
        response = self.client.patch(
            f"/api/v1/tickets/{self.ticket.ticket_id}/",
            {
                "assignedTeamId": self.other_team.pk,
                "assignedMemberId": self.manager.pk,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.assigned_team_id, self.team.pk)
