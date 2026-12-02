---
id: "symbol:frontend/src/components/Items/AddItem.tsx#AddItem"
type: "symbol"
kind: "component"
path: "frontend/src/components/Items/AddItem.tsx"
lines: "40-141"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "AddItem"
---

# AddItem

**component** · lines 40-141 · in [[files/frontend/src/components/Items/AddItem.tsx.md|frontend/src/components/Items/AddItem.tsx]]

Dialog trigger and form (zod: title required, description optional) that sends `ItemCreate` to `ItemsService.createItem` (`POST /api/v1/items/`); on success toasts "Item created successfully", resets and closes; always invalidates `["items"]`.

## Relationships

### Part of

- [[files/frontend/src/components/Items/AddItem.tsx.md|frontend/src/components/Items/AddItem.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.createItem.md|ItemsService.createItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/create-an-item|Create an item]] (step 2)
