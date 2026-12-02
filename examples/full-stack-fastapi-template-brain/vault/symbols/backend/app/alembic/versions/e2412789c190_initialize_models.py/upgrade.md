---
id: "symbol:backend/app/alembic/versions/e2412789c190_initialize_models.py#upgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/e2412789c190_initialize_models.py"
lines: "19-46"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "upgrade"
---

# upgrade

**function** · lines 19-46 · in [[files/backend/app/alembic/versions/e2412789c190_initialize_models.py.md|backend/app/alembic/versions/e2412789c190_initialize_models.py]]

Creates the `user` table (email, is_active, is_superuser, full_name, integer id, hashed_password) with a unique email index, then the `item` table (title, description, integer id, owner_id FK to user).

## Relationships

### Part of

- [[files/backend/app/alembic/versions/e2412789c190_initialize_models.py.md|backend/app/alembic/versions/e2412789c190_initialize_models.py]]
