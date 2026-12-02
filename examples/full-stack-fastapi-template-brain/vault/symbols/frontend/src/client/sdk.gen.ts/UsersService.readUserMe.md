---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.readUserMe"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "151-158"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.readUserMe"
---

# UsersService.readUserMe

**method** · lines 151-158 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

GET `/api/v1/users/me`: returns the logged-in `UserPublic`. `useAuth` uses it as the `currentUser` query.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout/admin.tsx/Route|Route]], [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 2)
- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 6)
