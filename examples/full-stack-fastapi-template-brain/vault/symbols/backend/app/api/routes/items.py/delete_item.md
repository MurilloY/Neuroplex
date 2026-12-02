---
id: "symbol:backend/app/api/routes/items.py#delete_item"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/items.py"
lines: "99-113"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "delete_item"
---

# delete_item

**route** · lines 99-113 · in [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

DELETE `/items/{id}`: deletes the item after the owner-or-superuser check and returns a `Message`.

## Relationships

### Part of

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_items.py/test_delete_item|test_delete_item]], [[symbols/backend/tests/api/routes/test_items.py/test_delete_item_not_found|test_delete_item_not_found]], [[symbols/backend/tests/api/routes/test_items.py/test_delete_item_not_enough_permissions|test_delete_item_not_enough_permissions]], [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.deleteItem.md|ItemsService.deleteItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
