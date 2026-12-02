---
id: "symbol:backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py#downgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py"
lines: "30-37"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "downgrade"
---

# downgrade

**function** · lines 30-37 · in [[files/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py.md|backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py]]

Restores the plain (non-cascading) `item_owner_id_fkey` and makes `owner_id` nullable again.

## Relationships

### Part of

- [[files/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py.md|backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py]]
