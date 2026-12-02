---
id: "flow:create-an-item"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Create an item"
---

# Create an item

The Add Item dialog validates title/description and posts them to `POST /items/`; the backend sets `owner_id` to the authenticated user and inserts the row. On settle the dialog invalidates `["items"]`, so the items table refetches.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/_layout/items.tsx/Items|Items]]: Items page body: heading, the `AddItem` dialog trigger and the items table.
2. [[symbols/frontend/src/components/Items/AddItem.tsx/AddItem|AddItem]]: Dialog trigger and form (zod: title required, description optional) that sends `ItemCreate` to `ItemsService.createItem` (`POST /api/v1/items/`); on success to…
3. [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.createItem.md|ItemsService.createItem]]: POST `/api/v1/items/` with `ItemCreate` (title, description); the backend sets the owner to the caller. Used by the AddItem dialog.
4. [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]]: Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credenti…
5. [[symbols/backend/app/api/routes/items.py/create_item|create_item]]: POST `/items/`: validates `ItemCreate`, sets `owner_id` to the current user, commits and returns the new `ItemPublic` (the insert is done inline, not through `…
6. [[symbols/backend/app/models.py/Item|Item]]: The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.
7. [[symbols/frontend/src/routes/_layout/items.tsx/ItemsTableContent|ItemsTableContent]]: Suspends on the `["items"]` query (`ItemsService.readItems`, skip 0, limit 100); shows a "You don't have any items yet" empty state or the items `DataTable`. O…
