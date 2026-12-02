---
id: "symbol:frontend/src/client/sdk.gen.ts#ItemsService.deleteItem"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "325-332"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ItemsService.deleteItem"
---

# ItemsService.deleteItem

**method** · lines 325-332 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

DELETE `/api/v1/items/{id}`; only the owner or a superuser may delete. Used by the DeleteItem dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/delete_item|delete_item]]

### Used by

- Called by: [[symbols/frontend/src/components/Items/DeleteItem.tsx/DeleteItem|DeleteItem]]
