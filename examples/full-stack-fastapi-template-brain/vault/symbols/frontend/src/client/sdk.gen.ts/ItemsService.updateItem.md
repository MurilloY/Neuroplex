---
id: "symbol:frontend/src/client/sdk.gen.ts#ItemsService.updateItem"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "353-364"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ItemsService.updateItem"
---

# ItemsService.updateItem

**method** · lines 353-364 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

PUT `/api/v1/items/{id}` with `ItemUpdate` (partial fields applied); owner or superuser only. Used by the EditItem dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/update_item|update_item]]

### Used by

- Called by: [[symbols/frontend/src/components/Items/EditItem.tsx/EditItem|EditItem]]

### Flows

- [[flows/edit-an-item|Edit an item]] (step 4)
