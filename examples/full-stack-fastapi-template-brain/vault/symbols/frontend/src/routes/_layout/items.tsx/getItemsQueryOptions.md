---
id: "symbol:frontend/src/routes/_layout/items.tsx#getItemsQueryOptions"
type: "symbol"
kind: "function"
path: "frontend/src/routes/_layout/items.tsx"
lines: "12-18"
tags:
  - "neuroplex/symbol"
aliases:
  - "getItemsQueryOptions"
---

# getItemsQueryOptions

**function** · lines 12-18 · in [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]

React Query options for the items list: key `["items"]`, fetching `ItemsService.readItems` with skip 0 and limit 100.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItems.md|ItemsService.readItems]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout/items.tsx/ItemsTableContent|ItemsTableContent]]

### Flows

- [[flows/list-items|List items]] (step 4)
