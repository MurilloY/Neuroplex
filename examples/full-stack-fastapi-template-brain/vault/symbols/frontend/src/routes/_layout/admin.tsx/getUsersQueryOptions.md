---
id: "symbol:frontend/src/routes/_layout/admin.tsx#getUsersQueryOptions"
type: "symbol"
kind: "function"
path: "frontend/src/routes/_layout/admin.tsx"
lines: "12-18"
tags:
  - "neuroplex/symbol"
aliases:
  - "getUsersQueryOptions"
---

# getUsersQueryOptions

**function** · lines 12-18 · in [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

React Query options for the admin list: key `["users"]`, fetching `UsersService.readUsers` with skip 0 and limit 100.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUsers.md|UsersService.readUsers]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout/admin.tsx/UsersTableContent|UsersTableContent]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 6)
