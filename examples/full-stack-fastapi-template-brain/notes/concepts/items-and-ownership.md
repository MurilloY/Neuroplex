# Items and ownership

Items are the sample domain entity: a title and description owned by a user (`owner_id`, cascade-deleted with the owner). Regular users can only list, read, edit and delete their own items; superusers can act on all of them.

## Where it lives

- `Item` (backend/app/models.py): The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.
- `backend/app/api/routes/items.py`: Items CRUD router under `/items` (tag `items`). Every endpoint requires a logged-in user; regular users only see and change their own items, superusers see and change all.
- `read_items` (backend/app/api/routes/items.py): GET `/items/?skip&limit`: returns `ItemsPublic` ordered by `created_at` desc with a total `count`; superusers get every item, other users only items whose `owner_id` is theirs.
- `create_item` (backend/app/api/routes/items.py): POST `/items/`: validates `ItemCreate`, sets `owner_id` to the current user, commits and returns the new `ItemPublic` (the insert is done inline, not through `crud.create_item`).
- `update_item` (backend/app/api/routes/items.py): PUT `/items/{id}`: applies only the fields set in `ItemUpdate` after the same 404/403 owner-or-superuser check, then commits and returns the item.
- `delete_item` (backend/app/api/routes/items.py): DELETE `/items/{id}`: deletes the item after the owner-or-superuser check and returns a `Message`.
- `read_item` (backend/app/api/routes/items.py): GET `/items/{id}`: returns one item; 404 if missing, 403 "Not enough permissions" if the caller is neither the owner nor a superuser.
- `create_item` (backend/app/crud.py): Creates an `Item` from `ItemCreate` with `owner_id` set to the given user, commits and returns it. Currently only used by the test helper `create_random_item`; the `POST /items/` route performs the same insert inline.
- `frontend/src/routes/_layout/items.tsx`: `/items` page: lists the user's items (all items for superusers) in a `DataTable` with an empty state and an AddItem button.
- `frontend/src/components/Items`: UI for managing items on the `/items` page: table columns (with copy-ID button), a per-row actions menu and the add/edit/delete dialogs. Each dialog calls the generated `ItemsService` inside a React Query mutation, shows a toast and invalidates the `items` query; ownership is enforced by the backend, not here.
- `AddItem` (frontend/src/components/Items/AddItem.tsx): Dialog trigger and form (zod: title required, description optional) that sends `ItemCreate` to `ItemsService.createItem` (`POST /api/v1/items/`); on success toasts "Item created successfully", resets and closes; always invalidates `["items"]`.
- `EditItem` (frontend/src/components/Items/EditItem.tsx): Dropdown item opening a dialog to edit title and description; submits to `ItemsService.updateItem({ path: { id }, body })` (`PUT /items/{id}`), toasts and invalidates `["items"]`.
- `DeleteItem` (frontend/src/components/Items/DeleteItem.tsx): Destructive dropdown item opening a confirmation dialog; on confirm calls `ItemsService.deleteItem({ path: { id } })`, toasts, calls `onSuccess` and invalidates all queries.
- `ItemsService` (frontend/src/client/sdk.gen.ts): SDK wrapper for the backend `items` tag: CRUD over items, scoped to the current user unless they are a superuser.
