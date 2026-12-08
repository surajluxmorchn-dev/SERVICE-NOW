# Service-Now Backend

Django REST Framework API for Service-Now accounts and service-desk features.

## Requirements

- Python 3.10 or newer
- pip

## Local setup (Windows PowerShell)

From the `BackEnd` directory:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver
```

`seed_demo_data` imports the former dashboard and Knowledge Base examples into
the current database. It creates inactive demo-owner accounts with unusable
passwords and adds seven sample tickets for each active Employee account, one
for every ticket status. It only inserts missing records; it does not overwrite
existing tickets or articles. Do not run it against a production database.

If PowerShell prevents virtual environment activation, use the Python executable
directly instead:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

The API health endpoint is available at
`http://127.0.0.1:8000/api/v1/health/`.

## API

All responses use the shared `{ "success", "message", "data", "errors" }`
envelope. Authenticated endpoints require the token returned by sign-in:

```http
Authorization: Token <token>
```

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/sign-up/` | Create an account |
| POST | `/api/v1/auth/sign-in/` | Sign in and receive an API token |
| POST | `/api/v1/auth/sign-out/` | Revoke the current token |
| POST | `/api/v1/auth/security/change-password/` | Change password and revoke the current token |
| GET, DELETE | `/api/v1/auth/security/sessions/current/` | Review or revoke the current session |
| GET | `/api/v1/auth/security/login-history/` | Read the latest 50 sign-in events |
| GET | `/api/v1/auth/me/` | Get the current account |
| PATCH | `/api/v1/auth/users/<id>/role/` | Admin-only role change |
| GET | `/api/v1/auth/users/` | Admin-only account directory |
| POST | `/api/v1/auth/forgot-password/` | Send a password recovery code |
| POST | `/api/v1/auth/otp/verify/` | Verify a recovery code and receive a short-lived reset token |
| POST | `/api/v1/auth/forgot-password/reset/` | Set a new password with the reset token |
| GET, PATCH | `/api/v1/profile/` | Read or update the signed-in user's profile |
| GET, PATCH | `/api/v1/settings/` | Read or update the signed-in user's preferences |
| GET, POST | `/api/v1/tickets/` | List visible tickets or create one |
| GET, PATCH, DELETE | `/api/v1/tickets/<ticket-id>/` | Read or manage a ticket |
| GET | `/api/v1/dashboard/admin/` | Admin dashboard summary |
| GET | `/api/v1/dashboard/management/` | Management dashboard summary |
| GET | `/api/v1/dashboard/employee/` | Employee dashboard summary |
| GET | `/api/v1/reports/`, `/api/v1/reports/tickets/`, `/api/v1/reports/team/` | Management/Admin reports |
| GET | `/api/v1/knowledge/` | Browse published articles |
| GET | `/api/v1/knowledge/<slug>/` | Read an article |

Security activity records IP address and browser user-agent metadata, never
passwords. Failed sign-ins are associated with an account only when the entered
identifier matches an existing account. Session management reflects the current
DRF token session; this app currently issues one token per account.

Ticket list and Knowledge Base endpoints are paginated. Employees see only
their own tickets. Admin and Management accounts can see and update all tickets;
reports and article publishing are restricted to those roles.

Public registration accepts all three requested role values, but every new
account is assigned Employee access. Only Employee registration requires an
Employee ID; Admin and Management requests omit it but still need an existing
Admin to promote the account through **Access → Manage Accounts**. Create the
first privileged account from the Backend directory with
`python manage.py createsuperuser`; sign in with its email or username. Do not
store its password in source control.

Password recovery requires working SMTP settings. Configure `EMAIL_HOST`,
`EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, and the TLS/SSL options
in `.env`; the service intentionally returns an error if mail delivery fails.
Recovery codes expire after 10 minutes, allow at most five attempts, and are
stored hashed. Account creation, sign-in, reset requests, and code verification
are rate-limited. Successful code verification issues a one-use reset token that
expires after five minutes.

## Configuration

Environment variables are loaded from `.env`. `.env.example` lists the supported
settings:

- `DJANGO_SECRET_KEY`: Django secret key; use a strong private value outside
  local development.
- `DJANGO_DEBUG`: enables Django debug mode when set to `True`.
- `DJANGO_ALLOWED_HOSTS`: comma-separated allowed host names.
- `CORS_ALLOWED_ORIGINS`: comma-separated frontend origins; Vite's default
  development origins are included.
- `DATABASE_URL`: optional PostgreSQL connection URL. Set it to your Neon
  connection string to use Neon; leave it blank to keep the default SQLite
  configuration.
- `EMAIL_*` and `DEFAULT_FROM_EMAIL`: SMTP delivery settings for password
  recovery. Do not commit credentials.

The local `.env` file is ignored by Git. Do not commit production secrets.

## Project layout

- `config/`: project settings and ASGI, WSGI, and root URL configuration.
- `apps/common/`: shared API scaffolding and health check.
- `apps/Auth/`: sign-in, signup, email OTP recovery, and account roles.
- `apps/Navbar/`: profile and per-user settings APIs.
- `apps/Sidebar/`: role dashboards, tickets, reports, and Knowledge Base APIs.
- `apps/Sidebar/MainSidebar/KnowledgeBase/`: Knowledge Base models and migrations.
- `apps/common/api/`: reusable response and exception formatting.

The default API permission is authenticated access; the health check is
explicitly available without sign-in.

## Tests

Run the backend checks and tests with:

```powershell
python manage.py check
python manage.py test
```

## Neon PostgreSQL

1. Create a Neon project and database, then copy its PostgreSQL connection
   string from the Neon dashboard. Use the pooled connection string for the
   Django web app and keep `sslmode=require` in the URL.
2. Set `DATABASE_URL` in `BackEnd/.env` to that connection string. Never commit
   `.env` or share the connection string; it contains your database password.
3. Install the backend requirements in the active virtual environment:

   ```powershell
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

4. Run Django's configuration check:

   ```powershell
   .\.venv\Scripts\python.exe manage.py check
   ```

When `DATABASE_URL` is non-empty, Django uses Neon over SSL. If it is blank,
Django retains the default SQLite configuration. To verify that Neon accepts
connections after configuring the URL, run this from `BackEnd`:

```powershell
.\.venv\Scripts\python.exe -c "import os; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings'); import django; django.setup(); from django.db import connection; connection.ensure_connection(); print('Database connection successful'); connection.close()"
```

That command opens and closes a connection but does not run migrations. Run
`python manage.py migrate` after configuring a database to create application
tables.
