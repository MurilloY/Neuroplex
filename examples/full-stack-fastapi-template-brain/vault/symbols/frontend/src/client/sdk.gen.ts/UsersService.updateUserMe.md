---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.updateUserMe"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "165-176"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.updateUserMe"
---

# UsersService.updateUserMe

**method** · lines 165-176 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

PATCH `/api/v1/users/me` with `UserUpdateMe` (full name and/or email). Used by the UserInformation settings form.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]]

### Used by

- Called by: [[symbols/frontend/src/components/UserSettings/UserInformation.tsx/UserInformation|UserInformation]]
