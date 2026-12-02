---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.updateUser"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "246-257"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.updateUser"
---

# UsersService.updateUser

**method** · lines 246-257 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

PATCH `/api/v1/users/{user_id}` with `UserUpdate` (superuser only), including optional password and flags. Used by the admin EditUser dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user|update_user]]

### Used by

- Called by: [[symbols/frontend/src/components/Admin/EditUser.tsx/EditUser|EditUser]]
