---
id: "symbol:frontend/src/client/sdk.gen.ts#ItemsService.readItems"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "293-300"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ItemsService.readItems"
---

# ItemsService.readItems

**method** · lines 293-300 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

GET `/api/v1/items/` with `skip`/`limit`; returns `ItemsPublic` (all items for superusers, only own items otherwise). Feeds the items page table.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/read_items|read_items]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout/items.tsx/getItemsQueryOptions|getItemsQueryOptions]]

### Flows

- [[flows/list-items|List items]] (step 5)
