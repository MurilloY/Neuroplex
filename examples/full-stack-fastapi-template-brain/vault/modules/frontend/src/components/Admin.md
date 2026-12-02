---
id: "module:frontend/src/components/Admin"
type: "module"
path: "frontend/src/components/Admin"
tags:
  - "neuroplex/module"
  - "admin"
  - "superuser"
  - "users"
aliases:
  - "Admin"
---

# frontend/src/components/Admin

UI for superuser user management on the `/admin` page: the users table column definitions, a per-row actions menu, and dialogs to create, edit and delete users. Each dialog wraps a generated `UsersService` call in a React Query mutation, shows a toast and invalidates the `users` query so the table refreshes.

## Relationships

### Contains

- [[files/frontend/src/components/Admin/AddUser.tsx.md|frontend/src/components/Admin/AddUser.tsx]]
- [[files/frontend/src/components/Admin/DeleteUser.tsx.md|frontend/src/components/Admin/DeleteUser.tsx]]
- [[files/frontend/src/components/Admin/EditUser.tsx.md|frontend/src/components/Admin/EditUser.tsx]]
- [[files/frontend/src/components/Admin/UserActionsMenu.tsx.md|frontend/src/components/Admin/UserActionsMenu.tsx]]
- [[files/frontend/src/components/Admin/columns.tsx.md|frontend/src/components/Admin/columns.tsx]]

### Part of

- [[modules/frontend/src/components|frontend/src/components]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/components/Common|frontend/src/components/Common]], [[modules/frontend/src/hooks|frontend/src/hooks]], [[modules/frontend/src/lib|frontend/src/lib]]

### Used by

- Depended on by: [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
