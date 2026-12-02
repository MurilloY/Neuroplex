---
id: "symbol:backend/app/api/routes/items.py#update_item"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/items.py"
lines: "75-96"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_item"
---

# update_item

**route** · lines 75-96 · in [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

PUT `/items/{id}`: applies only the fields set in `ItemUpdate` after the same 404/403 owner-or-superuser check, then commits and returns the item.

## Relationships

### Part of

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_items.py/test_update_item|test_update_item]], [[symbols/backend/tests/api/routes/test_items.py/test_update_item_not_found|test_update_item_not_found]], [[symbols/backend/tests/api/routes/test_items.py/test_update_item_not_enough_permissions|test_update_item_not_enough_permissions]], [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.updateItem.md|ItemsService.updateItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/edit-an-item|Edit an item]] (step 6)
