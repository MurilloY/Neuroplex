# List items

The `/items` page suspends on the `["items"]` query, which calls `GET /items/?skip=0&limit=100`; the backend returns all items for superusers or only the caller's own items, newest first, and the page shows them in the client-paginated `DataTable` (or an empty state).

## Steps

1. `Items` (frontend/src/routes/_layout/items.tsx): Items page body: heading, the `AddItem` dialog trigger and the items table.
2. `ItemsTable` (frontend/src/routes/_layout/items.tsx): Wraps `ItemsTableContent` in `Suspense` with the `PendingItems` skeleton.
3. `ItemsTableContent` (frontend/src/routes/_layout/items.tsx): Suspends on the `["items"]` query (`ItemsService.readItems`, skip 0, limit 100); shows a "You don't have any items yet" empty state or the items `DataTable`. Only the first 100 items are fetched and paged client-side.
4. `getItemsQueryOptions` (frontend/src/routes/_layout/items.tsx)
5. `ItemsService.readItems` (frontend/src/client/sdk.gen.ts): GET `/api/v1/items/` with `skip`/`limit`; returns `ItemsPublic` (all items for superusers, only own items otherwise). Feeds the items page table.
6. `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
7. `read_items` (backend/app/api/routes/items.py): GET `/items/?skip&limit`: returns `ItemsPublic` ordered by `created_at` desc with a total `count`; superusers get every item, other users only items whose `owner_id` is theirs.
8. `DataTable` (frontend/src/components/Common/DataTable.tsx): Renders headers and rows with `flexRender`, a "No results found." row when empty, and, only when there is more than one page, a footer with the visible range, a rows-per-page select (5/10/25/50) and first/previous/next/last buttons. Pagination is purely client-side over the rows it was given.
