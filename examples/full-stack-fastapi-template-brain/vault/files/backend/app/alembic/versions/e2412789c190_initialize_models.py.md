---
id: "file:backend/app/alembic/versions/e2412789c190_initialize_models.py"
type: "file"
path: "backend/app/alembic/versions/e2412789c190_initialize_models.py"
tags:
  - "neuroplex/file"
aliases:
  - "e2412789c190_initialize_models.py"
---

# backend/app/alembic/versions/e2412789c190_initialize_models.py

First migration (base revision): creates the `user` table with a unique `ix_user_email` index and the `item` table with an integer `owner_id` foreign key.

## Relationships

### Contains

- [[symbols/backend/app/alembic/versions/e2412789c190_initialize_models.py/upgrade|upgrade]] (function, L19-46)
- [[symbols/backend/app/alembic/versions/e2412789c190_initialize_models.py/downgrade|downgrade]] (function, L49-54)

### Part of

- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Uses

- Imports: [[packages/alembic|alembic]], [[packages/sqlalchemy|sqlalchemy]], [[packages/sqlmodel|sqlmodel]]
