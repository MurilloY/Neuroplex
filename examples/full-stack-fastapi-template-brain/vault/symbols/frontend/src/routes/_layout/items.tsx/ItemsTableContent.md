---
id: "symbol:frontend/src/routes/_layout/items.tsx#ItemsTableContent"
type: "symbol"
kind: "component"
path: "frontend/src/routes/_layout/items.tsx"
lines: "31-47"
tags:
  - "neuroplex/symbol"
aliases:
  - "ItemsTableContent"
---

# ItemsTableContent

**component** · lines 31-47 · in [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]

Suspends on the `["items"]` query (`ItemsService.readItems`, skip 0, limit 100); shows a "You don't have any items yet" empty state or the items `DataTable`. Only the first 100 items are fetched and paged client-side.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]

### Uses

- Calls: [[symbols/frontend/src/routes/_layout/items.tsx/getItemsQueryOptions|getItemsQueryOptions]]

### Flows

- [[flows/list-items|List items]] (step 3)
- [[flows/create-an-item|Create an item]] (step 7)
