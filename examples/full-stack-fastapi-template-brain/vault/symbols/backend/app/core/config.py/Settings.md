---
id: "symbol:backend/app/core/config.py#Settings"
type: "symbol"
kind: "class"
path: "backend/app/core/config.py"
lines: "15-88"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Settings"
---

# Settings

**class** · lines 15-88 · in [[files/backend/app/core/config.py.md|backend/app/core/config.py]]

All backend configuration as env-backed fields: API prefix `/api/v1`, `SECRET_KEY`, access-token lifetime (8 days), `FRONTEND_HOST` (CORS and email links), `FASTAPI_ENV`, `DATABASE_URL`, Sentry DSN, SMTP options, reset-token lifetime (48 h) and the first superuser credentials. Validators rewrite `postgres://` URLs to `postgresql+psycopg://`, default `EMAILS_FROM_NAME` to the project name, and raise (or only warn in development) if `SECRET_KEY`, the DB password or `FIRST_SUPERUSER_PASSWORD` are still `changethis`.

## Relationships

### Contains

- `Settings._use_psycopg_driver` (method, L33-40)
- `Settings._set_default_emails_from` (method, L51-55)
- [[symbols/backend/app/core/config.py/Settings.emails_enabled.md|Settings.emails_enabled]] (method, L59-62)
- `Settings._check_default_secret` (method, L68-77)
- `Settings._enforce_non_default_secrets` (method, L79-88)

### Part of

- [[files/backend/app/core/config.py.md|backend/app/core/config.py]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
