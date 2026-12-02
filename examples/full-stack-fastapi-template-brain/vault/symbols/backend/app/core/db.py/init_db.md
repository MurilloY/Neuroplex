---
id: "symbol:backend/app/core/db.py#init_db"
type: "symbol"
kind: "function"
path: "backend/app/core/db.py"
lines: "15-33"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "init_db"
---

# init_db

**function** · lines 15-33 · in [[files/backend/app/core/db.py.md|backend/app/core/db.py]]

Ensures the superuser from `FIRST_SUPERUSER`/`FIRST_SUPERUSER_PASSWORD` exists, creating it via `crud.create_user` with `is_superuser=True` if not. It does not create tables; Alembic migrations do.

## Relationships

### Part of

- [[files/backend/app/core/db.py.md|backend/app/core/db.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]

### Used by

- Called by: `init`, [[symbols/backend/tests/conftest.py/db|db]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
- [[concepts/superuser-administration|Superuser administration]]
