---
id: "module:backend"
type: "module"
path: "backend"
tags:
  - "neuroplex/module"
  - "backend"
  - "fastapi"
  - "python"
aliases:
  - "backend"
---

# backend

The Python backend project (managed with uv, built into the `backend` Docker image): the FastAPI application package `app` and its pytest suite `tests`, plus `alembic.ini`, `pyproject.toml` and the `scripts/` used to prestart (migrate + seed), lint, format and test. The app serves the REST API under `/api/v1` and, in production, the built frontend.

- Startup sequence (Docker, CI and FastAPI Cloud deploy): `scripts/prestart.sh` runs `alembic upgrade head` then `python app/initial_data.py` (creates the first superuser).
- Tests run with `FASTAPI_ENV=development` (so the private router is mounted) via `scripts/tests-start.sh` -> `scripts/test.sh` (coverage + pytest).
- Configuration comes from the repository-root `.env` (`app/core/config.py`).
- `vite build` writes the SPA into `backend/app/frontend`, which `app.frontend("/")` serves, so one container can host both.

## Relationships

### Contains

- [[files/backend/README.md.md|backend/README.md]]
- [[modules/backend/app|backend/app]]
- [[modules/backend/tests|backend/tests]]

### Part of

- [[Home|full-stack-fastapi-template]]
