# Edit an item

From a row's actions menu the user opens Edit Item, changes title or description and saves; `PUT /items/{id}` checks that the caller owns the item or is a superuser (403 otherwise) and applies only the provided fields, then the `items` query is invalidated.

## Steps

1. `columns` (frontend/src/components/Items/columns.tsx): Items table columns: ID (with `CopyId`), Title, Description ("No description" in italics when empty) and the actions menu.
2. `ItemActionsMenu` (frontend/src/components/Items/ItemActionsMenu.tsx): Ellipsis dropdown containing `EditItem` and `DeleteItem`, closing itself when either succeeds.
3. `EditItem` (frontend/src/components/Items/EditItem.tsx): Dropdown item opening a dialog to edit title and description; submits to `ItemsService.updateItem({ path: { id }, body })` (`PUT /items/{id}`), toasts and invalidates `["items"]`.
4. `ItemsService.updateItem` (frontend/src/client/sdk.gen.ts): PUT `/api/v1/items/{id}` with `ItemUpdate` (partial fields applied); owner or superuser only. Used by the EditItem dialog.
5. `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
6. `update_item` (backend/app/api/routes/items.py): PUT `/items/{id}`: applies only the fields set in `ItemUpdate` after the same 404/403 owner-or-superuser check, then commits and returns the item.
