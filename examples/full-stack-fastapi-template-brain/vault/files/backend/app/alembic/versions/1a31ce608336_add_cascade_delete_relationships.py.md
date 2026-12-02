---
id: "file:backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py"
type: "file"
path: "backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py"
tags:
  - "neuroplex/file"
aliases:
  - "1a31ce608336_add_cascade_delete_relationships.py"
---

# backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py

Migration making `item.owner_id` non-nullable and recreating its foreign key with `ON DELETE CASCADE`, so deleting a user deletes their items.

## Relationships

### Contains

- [[symbols/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py/upgrade|upgrade]] (function, L20-27)
- [[symbols/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py/downgrade|downgrade]] (function, L30-37)

### Part of

- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Uses

- Imports: [[packages/alembic|alembic]], [[packages/sqlalchemy|sqlalchemy]], [[packages/sqlmodel|sqlmodel]]
