---
id: "symbol:backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py#upgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py"
lines: "21-55"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "upgrade"
---

# upgrade

**function** · lines 21-55 · in [[files/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py.md|backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py]]

Enables `uuid-ossp`, adds `new_id`/`new_owner_id` UUID columns filled with `uuid_generate_v4()`, remaps each item's owner to the user's new UUID, drops the old integer columns and FK, renames the new ones and recreates the primary keys and `item_owner_id_fkey`.

## Relationships

### Part of

- [[files/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py.md|backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py]]
