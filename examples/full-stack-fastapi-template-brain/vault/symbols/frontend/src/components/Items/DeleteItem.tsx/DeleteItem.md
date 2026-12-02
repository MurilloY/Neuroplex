---
id: "symbol:frontend/src/components/Items/DeleteItem.tsx#DeleteItem"
type: "symbol"
kind: "component"
path: "frontend/src/components/Items/DeleteItem.tsx"
lines: "27-92"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "DeleteItem"
---

# DeleteItem

**component** · lines 27-92 · in [[files/frontend/src/components/Items/DeleteItem.tsx.md|frontend/src/components/Items/DeleteItem.tsx]]

Destructive dropdown item opening a confirmation dialog; on confirm calls `ItemsService.deleteItem({ path: { id } })`, toasts, calls `onSuccess` and invalidates all queries.

## Relationships

### Part of

- [[files/frontend/src/components/Items/DeleteItem.tsx.md|frontend/src/components/Items/DeleteItem.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.deleteItem.md|ItemsService.deleteItem]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
