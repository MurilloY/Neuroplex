---
id: "file:backend/app/core/config.py"
type: "file"
path: "backend/app/core/config.py"
tags:
  - "neuroplex/file"
aliases:
  - "config.py"
---

# backend/app/core/config.py

Defines the pydantic-settings `Settings` class and the module-level `settings` singleton used across the backend; reads the repository-root `.env`, normalizes the database URL to the psycopg driver and refuses default `changethis` secrets outside development.

## Relationships

### Contains

- [[symbols/backend/app/core/config.py/Settings|Settings]] (class, L15-88)
- `Settings._use_psycopg_driver` (method, L33-40)
- `Settings._set_default_emails_from` (method, L51-55)
- [[symbols/backend/app/core/config.py/Settings.emails_enabled.md|Settings.emails_enabled]] (method, L59-62)
- `Settings._check_default_secret` (method, L68-77)
- `Settings._enforce_non_default_secrets` (method, L79-88)

### Part of

- [[modules/backend/app/core|backend/app/core]]

### Uses

- Imports: [[packages/pydantic|pydantic]], [[packages/pydantic_settings|pydantic_settings]], [[packages/typing|typing]], [[packages/warnings|warnings]]

### Used by

- Imported by: [[files/backend/app/alembic/env.py.md|backend/app/alembic/env.py]], [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/api/main.py.md|backend/app/api/main.py]], [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/main.py.md|backend/app/main.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]], [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_private.py.md|backend/tests/api/routes/test_private.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
