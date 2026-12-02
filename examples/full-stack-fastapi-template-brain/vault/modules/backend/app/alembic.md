---
id: "module:backend/app/alembic"
type: "module"
path: "backend/app/alembic"
tags:
  - "neuroplex/module"
  - "alembic"
  - "database"
  - "migrations"
aliases:
  - "alembic"
---

# backend/app/alembic

Alembic migration environment for the PostgreSQL schema. `env.py` points Alembic at `SQLModel.metadata` from `app.models` (for autogenerate) and at `settings.DATABASE_URL`; the `versions` submodule holds the ordered migrations. `scripts/prestart.sh` runs `alembic upgrade head` before the app starts.

- Chain: `e2412789c190` (init) -> `9c0a54914c78` (varchar 255) -> `d98dd8ec85a3` (UUID ids) -> `1a31ce608336` (cascade delete) -> `fe56fa70289e` (created_at) = head.
- New migrations: change `app/models.py`, then `alembic revision --autogenerate -m ...` inside the backend container; `env.py` imports `app.models` so autogenerate sees the tables.
- `init_db` deliberately does not call `create_all`; the schema is owned by these migrations.
- The UUID migration requires the Postgres `uuid-ossp` extension.

## Relationships

### Contains

- [[files/backend/app/alembic/env.py.md|backend/app/alembic/env.py]]
- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/core|backend/app/core]]
