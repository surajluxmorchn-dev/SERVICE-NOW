# Database Configuration Report

## Configuration and behavior

Database settings are in `Backend/config/settings.py` and are selected using
`DATABASE_URL`:

- If unset or blank, Django uses SQLite at `Backend/db.sqlite3`.
- If set to a PostgreSQL URL, Django parses it with connection reuse and health
  checks enabled and requires SSL.
- Explicit SQLite URLs are parsed without PostgreSQL SSL options.

The `.env.example` file documents a PostgreSQL URL using `sslmode=require`.
Connection strings contain credentials; set them in the ignored `Backend/.env`
file or a deployment secret store, and do not commit or share them.

## Schema and data

Run `python manage.py migrate` against the intended database to create/update
the schema. The demo-data command is opt-in:

```powershell
python manage.py seed_demo_data
```

It inserts demo users, tickets, and Knowledge Base articles into whichever
database is currently configured. Demo users have unusable passwords. Do not
run the command against production data.

At the user's request, pending Django migrations were applied to the configured
`.env` database. The authorized demo-data seed created 25 shared demo tickets,
20 Knowledge Base articles, and seven filter-coverage tickets for each of two
active Employee accounts, for 39 tickets total. It also created inactive
demo-owner accounts. The command is idempotent and left existing records
unchanged. Backend automated tests continue to use an isolated test database.

## Frontend integration

The frontend reads tickets, reports, dashboards, Knowledge Base content,
profiles, and settings through the backend API. Persistent application records
are therefore stored by the configured Django database rather than frontend
fixture JSON. The frontend API origin is configurable with
`VITE_API_BASE_URL`; its development default is
`http://127.0.0.1:8000/api/v1`.

## Verification status

The backend system check and migration-drift check passed. All 21 automated
tests passed using an in-memory SQLite test database. The SQLite URL parsing
branch was also checked after making SSL conditional on the URL scheme. The
configured database accepted the migrations, and `migrate --check` reported no
pending migrations. A repeat seed run added 0 tickets and 0 articles; database
counts were 39 tickets and 20 articles.

An initial test invocation inherited the configured PostgreSQL URL and stopped
when Django found an already-existing test database. No deletion was performed;
the tests were rerun successfully against in-memory SQLite. No configured
database credentials were included in this report.
