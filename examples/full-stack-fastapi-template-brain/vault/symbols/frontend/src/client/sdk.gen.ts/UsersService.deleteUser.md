---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.deleteUser"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "218-225"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.deleteUser"
---

# UsersService.deleteUser

**method** · lines 218-225 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

DELETE `/api/v1/users/{user_id}` (superuser only; cannot delete yourself). Used by the admin DeleteUser dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]]

### Used by

- Called by: [[symbols/frontend/src/components/Admin/DeleteUser.tsx/DeleteUser|DeleteUser]]
