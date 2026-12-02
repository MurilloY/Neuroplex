---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.updatePasswordMe"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "183-194"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.updatePasswordMe"
---

# UsersService.updatePasswordMe

**method** · lines 183-194 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

PATCH `/api/v1/users/me/password` with `UpdatePassword` (current and new password). Used by the ChangePassword settings form.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]

### Used by

- Called by: [[symbols/frontend/src/components/UserSettings/ChangePassword.tsx/ChangePassword|ChangePassword]]
