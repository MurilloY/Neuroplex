---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.deleteUserMe"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "137-144"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.deleteUserMe"
---

# UsersService.deleteUserMe

**method** · lines 137-144 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

DELETE `/api/v1/users/me`: deletes the current user's account (and their items); superusers are refused. Used by the DeleteConfirmation dialog in settings.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]]

### Used by

- Called by: [[symbols/frontend/src/components/UserSettings/DeleteConfirmation.tsx/DeleteConfirmation|DeleteConfirmation]]

### Flows

- [[flows/delete-own-account|Delete own account]] (step 4)
