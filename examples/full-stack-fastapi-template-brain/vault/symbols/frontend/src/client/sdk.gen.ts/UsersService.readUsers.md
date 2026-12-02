---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.readUsers"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "105-112"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.readUsers"
---

# UsersService.readUsers

**method** · lines 105-112 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

GET `/api/v1/users/` with `skip`/`limit` query (superuser only); returns `UsersPublic`. Feeds the admin users table.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_users|read_users]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout/admin.tsx/getUsersQueryOptions|getUsersQueryOptions]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 7)
