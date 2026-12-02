---
id: "symbol:frontend/src/client/sdk.gen.ts#ItemsService.createItem"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "307-318"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ItemsService.createItem"
---

# ItemsService.createItem

**method** · lines 307-318 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/items/` with `ItemCreate` (title, description); the backend sets the owner to the caller. Used by the AddItem dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/create_item|create_item]]

### Used by

- Called by: [[symbols/frontend/src/components/Items/AddItem.tsx/AddItem|AddItem]]

### Flows

- [[flows/create-an-item|Create an item]] (step 3)
