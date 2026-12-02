---
id: "symbol:backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py#upgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py"
lines: "20-24"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "upgrade"
---

# upgrade

**function** · lines 20-24 · in [[files/backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py.md|backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py]]

Adds `created_at TIMESTAMP WITH TIME ZONE NULL` to `item` and `user`; existing rows keep NULL.

## Relationships

### Part of

- [[files/backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py.md|backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py]]
