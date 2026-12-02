---
id: "symbol:backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py#downgrade"
type: "symbol"
kind: "function"
path: "backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py"
lines: "57-90"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "downgrade"
---

# downgrade

**function** · lines 57-90 · in [[files/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py.md|backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py]]

Reverses the UUID switch: adds integer `old_id` columns backed by new sequences, renumbers rows, remaps owners, swaps the columns back and recreates keys and the FK.

## Relationships

### Part of

- [[files/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py.md|backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py]]
