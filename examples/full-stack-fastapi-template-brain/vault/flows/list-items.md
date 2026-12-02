---
id: "flow:list-items"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "List items"
---

# List items

The `/items` page suspends on the `["items"]` query, which calls `GET /items/?skip=0&limit=100`; the backend returns all items for superusers or only the caller's own items, newest first, and the page shows them in the client-paginated `DataTable` (or an empty state).

## Relationships

### Steps

1. [[symbols/frontend/src/routes/_layout/items.tsx/Items|Items]]: Items page body: heading, the `AddItem` dialog trigger and the items table.
2. [[symbols/frontend/src/routes/_layout/items.tsx/ItemsTable|ItemsTable]]: Wraps `ItemsTableContent` in `Suspense` with the `PendingItems` skeleton.
3. [[symbols/frontend/src/routes/_layout/items.tsx/ItemsTableContent|ItemsTableContent]]: Suspends on the `["items"]` query (`ItemsService.readItems`, skip 0, limit 100); shows a "You don't have any items yet" empty state or the items `DataTable`. O…
4. [[symbols/frontend/src/routes/_layout/items.tsx/getItemsQueryOptions|getItemsQueryOptions]]: React Query options for the items list: key `["items"]`, fetching `ItemsService.readItems` with skip 0 and limit 100.
5. [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItems.md|ItemsService.readItems]]: GET `/api/v1/items/` with `skip`/`limit`; returns `ItemsPublic` (all items for superusers, only own items otherwise). Feeds the items page table.
6. [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]]: Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credenti…
7. [[symbols/backend/app/api/routes/items.py/read_items|read_items]]: GET `/items/?skip&limit`: returns `ItemsPublic` ordered by `created_at` desc with a total `count`; superusers get every item, other users only items whose `own…
8. [[symbols/frontend/src/components/Common/DataTable.tsx/DataTable|DataTable]]: Renders headers and rows with `flexRender`, a "No results found." row when empty, and, only when there is more than one page, a footer with the visible range,…
