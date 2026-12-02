---
id: "file:backend/app/alembic/env.py"
type: "file"
path: "backend/app/alembic/env.py"
tags:
  - "neuroplex/file"
aliases:
  - "env.py"
---

# backend/app/alembic/env.py

Alembic runtime configuration: loads logging from `alembic.ini`, imports `app.models` so `SQLModel.metadata` knows every table, takes the URL from settings (not from the ini file), enables `compare_type` so column type changes are detected, and runs migrations offline or online.

## Relationships

### Contains

- `get_url` (function, L33-34)
- [[symbols/backend/app/alembic/env.py/run_migrations_offline|run_migrations_offline]] (function, L37-55)
- [[symbols/backend/app/alembic/env.py/run_migrations_online|run_migrations_online]] (function, L58-80)

### Part of

- [[modules/backend/app/alembic|backend/app/alembic]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/alembic|alembic]], [[packages/logging|logging]], [[packages/os|os]], [[packages/sqlalchemy|sqlalchemy]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
