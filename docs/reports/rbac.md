# Role-Based Access Control (RBAC)

## Security model

The backend uses Django REST Framework token authentication. Authenticated API
views enforce authorization server-side; frontend route guards and sidebar
visibility are for navigation and do not grant access. A superuser's effective
role is Admin.

## Access matrix

| Capability | Employee | Management | Admin |
| --- | --- | --- | --- |
| Sign up, sign in, and use password recovery | Yes | Yes | Yes |
| Read and update own profile/settings | Yes | Yes | Yes |
| Create tickets | Yes | Yes | Yes |
| Read tickets | Own tickets | Tickets assigned to any team they belong to | All tickets |
| Update tickets | Own tickets, excluding management-controlled status, assignment, resolution, and progress updates | Tickets visible to their teams | All tickets |
| Delete tickets | No | Tickets visible to their teams | All tickets |
| Request Management access | Yes | No | No |
| Review access requests or assign roles/teams | No | No | Yes |
| Read role dashboard | Employee only | Management only | Admin only |
| Read reports | No | Reports scoped to their teams | Organization-wide reports |
| Browse published Knowledge Base articles | Yes | Yes | Yes |
| Create, edit, or unpublish Knowledge Base articles | No | Yes | Yes |
| Read management activity | No | Yes | Yes |
| Read ticket notifications | Notifications addressed to the signed-in user | Notifications addressed to the signed-in user | Notifications addressed to the signed-in user |
| View account directory | No | No | Yes |

## Accounts and access requests

- Public registration gives every new account Employee access. A requested
  privileged role is recorded but does not grant that role.
- Employees can submit a persistent Management access request through
  `POST /api/v1/auth/access-requests/`. Users can read their own requests;
  Admins can read the request queue.
- An Admin reviews a request through
  `POST /api/v1/auth/access-requests/<id>/review/`. Approval requires at least
  one valid team ID, changes the account role to Management, and assigns the
  selected teams. Rejection leaves the account as Employee. A reviewed request
  cannot be reviewed again.
- The Admin account directory is available through
  `GET /api/v1/auth/users/`. Admins can change a user's role and Management team
  memberships through `PATCH /api/v1/auth/users/<id>/role/`. Management users
  may belong to multiple teams. Superuser roles are protected from editing.
- `GET /api/v1/teams/` is available to Admin and Management. Admins see all
  teams; Management sees only their own teams and active Management members.

## Ticket workflow and privacy

- Employee ticket list/detail queries are limited to tickets owned by the
  signed-in employee.
- Management ticket list/detail queries are limited to tickets whose assigned
  team is one of that user's teams. Admins can access all tickets.
- Ticket assignment and Management member selection are validated on the
  server. A Management user can assign only to one of their teams; an assigned
  member must belong to the selected team.
- Management and Admin can update ticket status and assignment, add resolution,
  hold, and delay details, and add progress comments. On-hold status requires a
  reason. Ticket changes are recorded in ticket activity history.
- Ticket update notifications are addressed to the ticket owner. Listing or
  marking a notification read is restricted to its recipient.
- Category-to-team defaults are provided for recognized categories. Existing
  unmapped tickets are not automatically exposed to Management teams.

## Reports and Knowledge Base

- Admin reports are served by `/api/v1/admin-reports/overview/`,
  `/api/v1/admin-reports/tickets/`, and `/api/v1/admin-reports/teams/`.
- Management reports are served by `/api/v1/management-reports/overview/`,
  `/api/v1/management-reports/tickets/`, `/api/v1/management-reports/teams/`,
  and `/api/v1/management-reports/individuals/`. The report queries are
  restricted to the caller's assigned teams.
- The legacy `/api/v1/reports/...` endpoints remain Admin-only.
- Delay metrics use the existing `Overdue` ticket status. No SLA target is
  configured; reports indicate that SLA comparisons are unavailable rather
  than inventing a threshold.
- All roles can read published Knowledge Base articles. Article creation,
  editing, and deletion are limited to Admin and Management.

## Frontend behavior

- The SPA routes each role to its own dashboard and restricts account access,
  Management access requests, and reports to the appropriate role.
- Admins can review access requests and assign multiple teams from the account
  access page. Employees can submit and view their Management access request.
- Management ticket edit controls expose assignment and resolution workflow;
  ticket history and recipient notifications are visible in the UI.
- The shared report page chooses the Admin or Management endpoint based on the
  authenticated role. Server authorization remains authoritative.

## Database migrations

Apply migrations before starting the updated backend:

```powershell
python manage.py migrate
```

The RBAC schema is introduced in the Auth access-request migration and Sidebar
team/ticket workflow migration. The existing security history/session
migration is unchanged.

## Verification

The Auth and common backend test modules cover access requests, team-scoped
ticket workflows, ticket history and notification privacy, report-role
separation, dashboard access, Knowledge Base write access, and demo ticket
coverage. The latest validation ran 37 tests successfully, passed Django's
system check and migration consistency check, and passed frontend lint and
production build.
