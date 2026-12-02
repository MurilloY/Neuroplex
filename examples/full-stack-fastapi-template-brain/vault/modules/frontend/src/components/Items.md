---
id: "module:frontend/src/components/Items"
type: "module"
path: "frontend/src/components/Items"
tags:
  - "neuroplex/module"
  - "crud"
  - "items"
  - "ui"
aliases:
  - "Items"
---

# frontend/src/components/Items

UI for managing items on the `/items` page: table columns (with copy-ID button), a per-row actions menu and the add/edit/delete dialogs. Each dialog calls the generated `ItemsService` inside a React Query mutation, shows a toast and invalidates the `items` query; ownership is enforced by the backend, not here.

## Relationships

### Contains

- [[files/frontend/src/components/Items/AddItem.tsx.md|frontend/src/components/Items/AddItem.tsx]]
- [[files/frontend/src/components/Items/DeleteItem.tsx.md|frontend/src/components/Items/DeleteItem.tsx]]
- [[files/frontend/src/components/Items/EditItem.tsx.md|frontend/src/components/Items/EditItem.tsx]]
- [[files/frontend/src/components/Items/ItemActionsMenu.tsx.md|frontend/src/components/Items/ItemActionsMenu.tsx]]
- [[files/frontend/src/components/Items/columns.tsx.md|frontend/src/components/Items/columns.tsx]]

### Part of

- [[modules/frontend/src/components|frontend/src/components]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/components/Common|frontend/src/components/Common]], [[modules/frontend/src/hooks|frontend/src/hooks]], [[modules/frontend/src/lib|frontend/src/lib]]

### Used by

- Depended on by: [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
