---
id: "concept:configuration-and-environments"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Configuration and environments"
---

# Configuration and environments

All backend settings come from the root `.env` through a pydantic-settings class; `FASTAPI_ENV=development` relaxes the default-secret check, mounts the test-only private API and disables Sentry, while deployments must set real secrets. The same file feeds Docker Compose and the Playwright tests.

## Relationships

### Members

- [[files/backend/app/api/main.py.md|backend/app/api/main.py]]: Builds `api_router` by including the `login`, `users`, `utils` and `items` routers, plus `private` only when `settings.FASTAPI_ENV == "development"`. `app/main…
- [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]]: Router under `/private` (tag `private`) that creates users without authentication. Only mounted when `FASTAPI_ENV == "development"`; the Playwright tests use i…
- [[files/backend/app/core/config.py.md|backend/app/core/config.py]]: Defines the pydantic-settings `Settings` class and the module-level `settings` singleton used across the backend; reads the repository-root `.env`, normalizes…
- [[files/deployment-docker-compose.md.md|deployment-docker-compose.md]]: Guide to self-hosting with Docker Compose on a server: preparation, copying the code, environment variables and secrets, deploying with `compose.deploy.yml` (T…
- [[files/deployment.md.md|deployment.md]]: Guide to deploying on FastAPI Cloud: create the app with `backend` as application directory, attach PostgreSQL (Neon/Supabase), set required env vars and secre…
- [[files/development.md.md|development.md]]: Local development guide: run `db` and `mailpit` via Docker Compose, the backend with `uv run fastapi dev` after `prestart.sh`, the frontend with `bun run dev`;…
- [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]]: Loads the repository-root `.env` with dotenv and exports the first superuser's email and password for the tests.
- [[symbols/backend/app/core/config.py/Settings|Settings]]: All backend configuration as env-backed fields: API prefix `/api/v1`, `SECRET_KEY`, access-token lifetime (8 days), `FRONTEND_HOST` (CORS and email links), `FA…
