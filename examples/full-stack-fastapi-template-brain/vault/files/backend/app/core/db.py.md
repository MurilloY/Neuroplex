---
id: "file:backend/app/core/db.py"
type: "file"
path: "backend/app/core/db.py"
tags:
  - "neuroplex/file"
aliases:
  - "db.py"
---

# backend/app/core/db.py

Creates the global SQLModel/SQLAlchemy `engine` from `settings.DATABASE_URL` (with `pool_pre_ping`) and provides `init_db` to seed the first superuser. Imports `app.models` first so all table relationships are registered.

## Relationships

### Contains

- [[symbols/backend/app/core/db.py/init_db|init_db]] (function, L15-33)

### Part of

- [[modules/backend/app/core|backend/app/core]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/sqlmodel|sqlmodel]]

### Used by

- Imported by: [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/initial_data.py.md|backend/app/initial_data.py]], [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
