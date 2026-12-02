# Create an item

The Add Item dialog validates title/description and posts them to `POST /items/`; the backend sets `owner_id` to the authenticated user and inserts the row. On settle the dialog invalidates `["items"]`, so the items table refetches.

## Steps

1. `Items` (frontend/src/routes/_layout/items.tsx): Items page body: heading, the `AddItem` dialog trigger and the items table.
2. `AddItem` (frontend/src/components/Items/AddItem.tsx): Dialog trigger and form (zod: title required, description optional) that sends `ItemCreate` to `ItemsService.createItem` (`POST /api/v1/items/`); on success toasts "Item created successfully", resets and closes; always invalidates `["items"]`.
3. `ItemsService.createItem` (frontend/src/client/sdk.gen.ts): POST `/api/v1/items/` with `ItemCreate` (title, description); the backend sets the owner to the caller. Used by the AddItem dialog.
4. `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
5. `create_item` (backend/app/api/routes/items.py): POST `/items/`: validates `ItemCreate`, sets `owner_id` to the current user, commits and returns the new `ItemPublic` (the insert is done inline, not through `crud.create_item`).
6. `Item` (backend/app/models.py): The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.
7. `ItemsTableContent` (frontend/src/routes/_layout/items.tsx): Suspends on the `["items"]` query (`ItemsService.readItems`, skip 0, limit 100); shows a "You don't have any items yet" empty state or the items `DataTable`. Only the first 100 items are fetched and paged client-side.
