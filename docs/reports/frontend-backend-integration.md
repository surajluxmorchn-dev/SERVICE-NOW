# Frontend and Backend Integration Report

## Integration map

| Frontend capability | Backend API |
| --- | --- |
| Sign in / sign out / current account | `/api/v1/auth/sign-in/`, `/sign-out/`, `/me/` |
| Sign up | `/api/v1/auth/sign-up/` |
| Forgot password / OTP / reset | `/api/v1/auth/forgot-password/`, `/otp/verify/`, `/forgot-password/reset/` |
| Admin, Management, Employee dashboards | `/api/v1/dashboard/admin/`, `/management/`, `/employee/` |
| Tickets | `/api/v1/tickets/` and `/api/v1/tickets/<ticket-id>/` |
| Reports | `/api/v1/reports/`, `/reports/tickets/`, `/reports/team/` |
| Knowledge Base | `/api/v1/knowledge/` and `/api/v1/knowledge/<slug>/` |
| Profile and preferences | `/api/v1/profile/`, `/api/v1/settings/` |
| Management activity | `/api/v1/activities/` |

The shared Axios client attaches the stored DRF token and handles paginated
ticket and Knowledge Base collections. The API base can be overridden with
`VITE_API_BASE_URL`.

## Integration issues corrected during this audit

- Sidebar role selection now follows the authenticated account, so Management
  accounts get Management navigation instead of Admin navigation.
- The frontend report gate now recognizes the current `Admin` and `Management`
  role labels returned after sign-in.
- The Employee Dashboard no longer links its Reports action to the
  Management-only dashboard.
- The dashboard back-button fallback now returns to the signed-in user's own
  dashboard.
- PostgreSQL SSL is no longer injected into an explicit SQLite URL.
- Signup now rolls user/profile creation back together on database failure,
  logs the failure, and returns a clear database/migration message. The
  frontend presents failures as errors rather than green success notices.
- On successful signup, the frontend redirects to sign-in for the role the
  backend actually assigned and displays a confirmation there.
- Signup ignores only Django's user-attribute similarity validator; the
  password length, complexity, common-password, and numeric-only checks remain.
  Password reset continues to use the full configured validator list.
- Employee ID controls and validation now appear only on Employee signup.
  Admin/Management requests omit the ID while their accounts remain Employee
  access until an Admin promotes them.
- Employee ticket-submission errors are displayed inside the open form, and
  duplicate submissions are prevented while a request is in progress.
- Dashboard pages are lazy-loaded, and ticket filter options are keyboard
  operable buttons.

## Remaining limitations

- The frontend checks for a locally stored token at startup but does not call
  `/api/v1/auth/me/` to verify that token before rendering a protected route.
  An expired token is reported when an API request fails; automatic token
  clearing and redirect are not currently implemented.
- The backend has account-directory and role-update endpoints, but no
  corresponding account-management screen.
- Employees only see their own tickets. The original shared demo tickets belong
  to inactive demo owners; the seed command now adds seven current sample
  tickets per active Employee so the Employee's status and priority filters
  have records. Admin/Management can see all tickets. Published articles are
  available to every signed-in role.
- Settings are created per user when accessed, and management activity has no
  seeded records; those screens therefore do not start with organization-wide
  demo content.
- Team reports show ticket counts; there is no staffing/leave data model, so
  leave-related UI values cannot be sourced from persisted leave records.
- Backend automated tests use an isolated database. At the user's request,
  pending migrations were applied and demo data was seeded in the configured
  database: 39 tickets and 20 articles. Existing user and ticket records were
  not overwritten. The two active Employee accounts each have seven sample
  tickets covering all ticket statuses.
- The configured database currently has no active Admin or Management
  accounts. Privileged signup does not grant those roles; create the first
  Admin with `createsuperuser`, then promote accounts through the Admin API.
- Password recovery was tested with Django's in-memory email backend; live SMTP
  delivery was not tested.

## Validation

This audit checks route-to-endpoint coverage, role guards, API usage, database
configuration, and password-recovery configuration.

- `npm run lint` passed.
- `npm run build` passed; route-level lazy loading reduced the entry chunk to
  355.56 KB. The largest generated chunk is 377.77 KB, below Vite's 500 KB
  advisory threshold.
- `python manage.py check` and
  `python manage.py makemigrations --check --dry-run` passed.
- All 21 backend tests passed with an in-memory SQLite test database.
- The SQLite URL options and Admin/Management report-access rules passed
  focused assertions.
- `git diff --check` passed.
- The configured frontend and API returned HTTP 200; Django connected to
  Neon PostgreSQL and reported 39 tickets and 20 articles after seeding.
- A signed-in Employee API check returned 7 owned tickets, 20 Knowledge Base
  articles, and an HTTP 200 Employee dashboard.
- API tests verified ticket creation, owner-only Employee ticket visibility,
  staff-wide ticket access, all-role article access, all three role dashboards,
  and Admin/Management-only reports.

These checks do not prove live SMTP delivery or a successful signup against the
configured database using the user's own account details.
