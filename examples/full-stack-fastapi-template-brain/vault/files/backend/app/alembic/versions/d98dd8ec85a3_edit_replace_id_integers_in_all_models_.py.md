---
id: "file:backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py"
type: "file"
path: "backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py"
tags:
  - "neuroplex/file"
aliases:
  - "d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py"
---

# backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py

Migration converting the integer primary keys of `user` and `item` (and `item.owner_id`) to UUIDs, preserving relationships; downgrade rebuilds integer IDs with sequences.

## Relationships

### Contains

- [[symbols/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py/upgrade|upgrade]] (function, L21-55)
- [[symbols/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py/downgrade|downgrade]] (function, L57-90)

### Part of

- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Uses

- Imports: [[packages/alembic|alembic]], [[packages/sqlalchemy|sqlalchemy]], [[packages/sqlmodel|sqlmodel]]
