---
id: "flow:edit-an-item"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Edit an item"
---

# Edit an item

From a row's actions menu the user opens Edit Item, changes title or description and saves; `PUT /items/{id}` checks that the caller owns the item or is a superuser (403 otherwise) and applies only the provided fields, then the `items` query is invalidated.

## Relationships

### Steps

1. [[symbols/frontend/src/components/Items/columns.tsx/columns|columns]]: Items table columns: ID (with `CopyId`), Title, Description ("No description" in italics when empty) and the actions menu.
2. [[symbols/frontend/src/components/Items/ItemActionsMenu.tsx/ItemActionsMenu|ItemActionsMenu]]: Ellipsis dropdown containing `EditItem` and `DeleteItem`, closing itself when either succeeds.
3. [[symbols/frontend/src/components/Items/EditItem.tsx/EditItem|EditItem]]: Dropdown item opening a dialog to edit title and description; submits to `ItemsService.updateItem({ path: { id }, body })` (`PUT /items/{id}`), toasts and inva…
4. [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.updateItem.md|ItemsService.updateItem]]: PUT `/api/v1/items/{id}` with `ItemUpdate` (partial fields applied); owner or superuser only. Used by the EditItem dialog.
5. [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]]: Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credenti…
6. [[symbols/backend/app/api/routes/items.py/update_item|update_item]]: PUT `/items/{id}`: applies only the fields set in `ItemUpdate` after the same 404/403 owner-or-superuser check, then commits and returns the item.
