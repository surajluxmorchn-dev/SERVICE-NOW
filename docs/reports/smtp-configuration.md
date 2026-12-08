# SMTP Configuration Report

## Configuration

The Django backend loads environment variables from `Backend/.env`. The
supported mail settings are:

| Variable | Purpose |
| --- | --- |
| `EMAIL_BACKEND` | Django mail backend; defaults to SMTP |
| `EMAIL_HOST` | SMTP server hostname |
| `EMAIL_PORT` | SMTP port |
| `EMAIL_HOST_USER` | SMTP account name |
| `EMAIL_HOST_PASSWORD` | SMTP credential |
| `EMAIL_USE_TLS` | Enable STARTTLS when supported by the provider |
| `EMAIL_USE_SSL` | Enable implicit TLS when supported by the provider |
| `DEFAULT_FROM_EMAIL` | Sender address |

`Backend/.env.example` shows the common port 587 + TLS arrangement. Use the
values required by the chosen mail provider; do not enable TLS and SSL together
unless the provider explicitly documents that setup. Keep actual credentials
in the ignored local `.env` or a deployment secret store, never in source
control or reports.

## Password recovery flow

`POST /api/v1/auth/forgot-password/` sends a six-digit code for an active
matching account. The response is intentionally generic for unknown accounts.
Codes are stored hashed, expire after 10 minutes, and allow at most five
verification attempts. Successful verification issues a one-use reset token
that expires after five minutes. `POST /api/v1/auth/forgot-password/reset/`
consumes that token and invalidates existing API tokens.

When mail delivery fails, the backend logs the SMTP failure and returns an
explicit service-unavailable response instead of reporting success.

## Verification status

- Automated password-recovery tests use Django's in-memory email backend.
- SMTP settings and failure handling were inspected.
- **A live SMTP delivery was not tested.** No production credentials were read
  or included in this report.

To verify a deployment, configure its secret values, then submit a password
recovery request for a test account and confirm delivery, expiry, and reset
behavior through the actual provider.
