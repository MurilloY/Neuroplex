---
id: "symbol:frontend/src/routes/_layout/admin.tsx#UsersTableContent"
type: "symbol"
kind: "component"
path: "frontend/src/routes/_layout/admin.tsx"
lines: "39-49"
tags:
  - "neuroplex/symbol"
aliases:
  - "UsersTableContent"
---

# UsersTableContent

**component** · lines 39-49 · in [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

Suspends on the `["users"]` query (`UsersService.readUsers`, skip 0, limit 100), adds an `isCurrentUser` flag to each row and renders the admin `columns` in a `DataTable`.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

### Uses

- Calls: [[symbols/frontend/src/routes/_layout/admin.tsx/getUsersQueryOptions|getUsersQueryOptions]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 5)
