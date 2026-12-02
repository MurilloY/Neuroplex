---
id: "module:backend/app"
type: "module"
path: "backend/app"
tags:
  - "neuroplex/module"
  - "backend"
  - "fastapi"
aliases:
  - "app"
---

# backend/app

The FastAPI backend package. `main.py` builds the ASGI app (CORS for FRONTEND_HOST, optional Sentry, all routes mounted under /api/v1, built frontend served at /), `models.py` defines the SQLModel tables and API schemas for users and items, `crud.py` holds the few database write/read helpers, and `utils.py` renders and sends transactional emails and signs password-reset JWTs. Submodules split out configuration/DB/security (`core`), HTTP routes and dependencies (`api`), and Alembic migrations (`alembic`).

- **Request path**: `main.py` -> `api/main.py` (`api_router`) -> `api/routes/*` -> `crud.py` / direct SQLModel queries -> `models.py` tables via the engine in `core/db.py`.
- **Schema layering in `models.py`**: `*Base` (shared fields) -> `*Create`/`*Update` (input) -> table class -> `*Public` (output). Separate `UserRegister` and `UserUpdateMe` prevent privilege escalation through self-service endpoints.
- **Operation IDs**: `custom_generate_unique_id` yields `<tag>-<name>`, which is what makes the generated frontend SDK readable; renaming a route function or tag renames the TS method.
- **Emails**: HTML templates in `email-templates/` are build output of `packages/react-email`; `utils.py` only fills placeholders with Jinja2.
- **Security details**: `authenticate` uses a dummy hash to avoid user enumeration by timing and transparently rehashes passwords when pwdlib asks to.
- `initial_data.py` is run from `scripts/prestart.sh` after `alembic upgrade head`.

## Relationships

### Contains

- [[files/backend/app/__init__.py.md|backend/app/__init__.py]]
- [[files/backend/app/crud.py.md|backend/app/crud.py]]
- [[files/backend/app/initial_data.py.md|backend/app/initial_data.py]]
- [[files/backend/app/main.py.md|backend/app/main.py]]
- [[files/backend/app/models.py.md|backend/app/models.py]]
- [[files/backend/app/utils.py.md|backend/app/utils.py]]
- [[modules/backend/app/alembic|backend/app/alembic]]
- [[modules/backend/app/api|backend/app/api]]
- [[modules/backend/app/core|backend/app/core]]

### Part of

- [[modules/backend|backend]]

### Uses

- Depends on: [[modules/backend/app/api|backend/app/api]], [[modules/backend/app/core|backend/app/core]]

### Used by

- Depended on by: [[modules/backend/app/alembic|backend/app/alembic]], [[modules/backend/app/api|backend/app/api]], [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/backend/app/core|backend/app/core]], [[modules/backend/tests|backend/tests]], [[modules/backend/tests/api/routes|backend/tests/api/routes]], [[modules/backend/tests/crud|backend/tests/crud]], [[modules/backend/tests/utils|backend/tests/utils]]
