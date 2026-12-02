---
id: "symbol:backend/app/api/routes/items.py#create_item"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/items.py"
lines: "61-72"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_item"
---

# create_item

**route** · lines 61-72 · in [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

POST `/items/`: validates `ItemCreate`, sets `owner_id` to the current user, commits and returns the new `ItemPublic` (the insert is done inline, not through `crud.create_item`).

## Relationships

### Part of

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_items.py/test_create_item|test_create_item]], [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.createItem.md|ItemsService.createItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/create-an-item|Create an item]] (step 5)
