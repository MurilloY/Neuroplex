---
id: "symbol:frontend/src/components/Items/EditItem.tsx#EditItem"
type: "symbol"
kind: "component"
path: "frontend/src/components/Items/EditItem.tsx"
lines: "45-143"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "EditItem"
---

# EditItem

**component** · lines 45-143 · in [[files/frontend/src/components/Items/EditItem.tsx.md|frontend/src/components/Items/EditItem.tsx]]

Dropdown item opening a dialog to edit title and description; submits to `ItemsService.updateItem({ path: { id }, body })` (`PUT /items/{id}`), toasts and invalidates `["items"]`.

## Relationships

### Part of

- [[files/frontend/src/components/Items/EditItem.tsx.md|frontend/src/components/Items/EditItem.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.updateItem.md|ItemsService.updateItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/edit-an-item|Edit an item]] (step 3)
