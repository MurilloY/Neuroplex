---
id: "file:backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py"
type: "file"
path: "backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py"
tags:
  - "neuroplex/file"
aliases:
  - "fe56fa70289e_add_created_at_to_user_and_item.py"
---

# backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py

Latest migration: adds nullable timezone-aware `created_at` columns to `user` and `item` (used to sort lists newest first).

## Relationships

### Contains

- [[symbols/backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py/upgrade|upgrade]] (function, L20-24)
- [[symbols/backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py/downgrade|downgrade]] (function, L27-31)

### Part of

- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Uses

- Imports: [[packages/alembic|alembic]], [[packages/sqlalchemy|sqlalchemy]], [[packages/sqlmodel|sqlmodel]]
