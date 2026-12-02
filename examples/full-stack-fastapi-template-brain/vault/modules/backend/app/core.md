---
id: "module:backend/app/core"
type: "module"
path: "backend/app/core"
tags:
  - "neuroplex/module"
  - "config"
  - "database"
  - "security"
aliases:
  - "core"
---

# backend/app/core

Backend infrastructure shared by every other backend module: typed settings loaded from the root `.env`, the SQLAlchemy engine plus first-superuser seeding, and password hashing / access-token signing. It has no HTTP code of its own; routes, CRUD, migrations and tests all import `settings`, `engine` and `security` from here.

- `config.py` is imported everywhere as `settings`; it reads the repository-root `.env` (one level above `backend/`).
- `db.py` owns the single SQLAlchemy `engine` (`pool_pre_ping=True`); `api/deps.get_db` opens a session per request on it.
- `security.py` is the only place that hashes or verifies passwords and signs access tokens (HS256 with `SECRET_KEY`). Token *decoding* lives in `api/deps.py` and reset-token logic in `app/utils.py`.
- Secrets left as `changethis` only warn in `FASTAPI_ENV=development`; anywhere else Settings raises at import, so a misconfigured deploy fails fast.
- Tables are created by Alembic, not `init_db` (the `create_all` call is commented out).

## Relationships

### Contains

- [[files/backend/app/core/__init__.py.md|backend/app/core/__init__.py]]
- [[files/backend/app/core/config.py.md|backend/app/core/config.py]]
- [[files/backend/app/core/db.py.md|backend/app/core/db.py]]
- [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Depends on: [[modules/backend/app|backend/app]]

### Used by

- Depended on by: [[modules/backend/app|backend/app]], [[modules/backend/app/alembic|backend/app/alembic]], [[modules/backend/app/api|backend/app/api]], [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/backend/tests|backend/tests]], [[modules/backend/tests/api/routes|backend/tests/api/routes]], [[modules/backend/tests/crud|backend/tests/crud]], [[modules/backend/tests/utils|backend/tests/utils]]
