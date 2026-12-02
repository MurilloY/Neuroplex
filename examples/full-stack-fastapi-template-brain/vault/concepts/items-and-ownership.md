---
id: "concept:items-and-ownership"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Items and ownership"
---

# Items and ownership

Items are the sample domain entity: a title and description owned by a user (`owner_id`, cascade-deleted with the owner). Regular users can only list, read, edit and delete their own items; superusers can act on all of them.

## Relationships

### Members

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]: Items CRUD router under `/items` (tag `items`). Every endpoint requires a logged-in user; regular users only see and change their own items, superusers see and…
- [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]: `/items` page: lists the user's items (all items for superusers) in a `DataTable` with an empty state and an AddItem button.
- [[modules/frontend/src/components/Items|frontend/src/components/Items]]: UI for managing items on the `/items` page: table columns (with copy-ID button), a per-row actions menu and the add/edit/delete dialogs. Each dialog calls the…
- [[symbols/backend/app/api/routes/items.py/create_item|create_item]]: POST `/items/`: validates `ItemCreate`, sets `owner_id` to the current user, commits and returns the new `ItemPublic` (the insert is done inline, not through `…
- [[symbols/backend/app/api/routes/items.py/delete_item|delete_item]]: DELETE `/items/{id}`: deletes the item after the owner-or-superuser check and returns a `Message`.
- [[symbols/backend/app/api/routes/items.py/read_item|read_item]]: GET `/items/{id}`: returns one item; 404 if missing, 403 "Not enough permissions" if the caller is neither the owner nor a superuser.
- [[symbols/backend/app/api/routes/items.py/read_items|read_items]]: GET `/items/?skip&limit`: returns `ItemsPublic` ordered by `created_at` desc with a total `count`; superusers get every item, other users only items whose `own…
- [[symbols/backend/app/api/routes/items.py/update_item|update_item]]: PUT `/items/{id}`: applies only the fields set in `ItemUpdate` after the same 404/403 owner-or-superuser check, then commits and returns the item.
- [[symbols/backend/app/crud.py/create_item|create_item]]: Creates an `Item` from `ItemCreate` with `owner_id` set to the given user, commits and returns it. Currently only used by the test helper `create_random_item`;…
- [[symbols/backend/app/models.py/Item|Item]]: The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]]: SDK wrapper for the backend `items` tag: CRUD over items, scoped to the current user unless they are a superuser.
- [[symbols/frontend/src/components/Items/AddItem.tsx/AddItem|AddItem]]: Dialog trigger and form (zod: title required, description optional) that sends `ItemCreate` to `ItemsService.createItem` (`POST /api/v1/items/`); on success to…
- [[symbols/frontend/src/components/Items/DeleteItem.tsx/DeleteItem|DeleteItem]]: Destructive dropdown item opening a confirmation dialog; on confirm calls `ItemsService.deleteItem({ path: { id } })`, toasts, calls `onSuccess` and invalidate…
- [[symbols/frontend/src/components/Items/EditItem.tsx/EditItem|EditItem]]: Dropdown item opening a dialog to edit title and description; submits to `ItemsService.updateItem({ path: { id }, body })` (`PUT /items/{id}`), toasts and inva…
