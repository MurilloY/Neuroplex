---
id: "symbol:backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py#upgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py"
lines: "20-27"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "upgrade"
---

# upgrade

**function** · lines 20-27 · in [[files/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py.md|backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py]]

Sets `item.owner_id` NOT NULL and replaces the owner foreign key with one using `ondelete='CASCADE'`.

## Relationships

### Part of

- [[files/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py.md|backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py]]
