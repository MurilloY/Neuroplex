---
id: "symbol:backend/app/api/routes/items.py#read_item"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/items.py"
lines: "48-58"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "read_item"
---

# read_item

**route** · lines 48-58 · in [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

GET `/items/{id}`: returns one item; 404 if missing, 403 "Not enough permissions" if the caller is neither the owner nor a superuser.

## Relationships

### Part of

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_items.py/test_read_item|test_read_item]], [[symbols/backend/tests/api/routes/test_items.py/test_read_item_not_found|test_read_item_not_found]], [[symbols/backend/tests/api/routes/test_items.py/test_read_item_not_enough_permissions|test_read_item_not_enough_permissions]], [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItem.md|ItemsService.readItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
