---
id: "file:frontend/src/routes/_layout/admin.tsx"
type: "file"
path: "frontend/src/routes/_layout/admin.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "admin.tsx"
---

# frontend/src/routes/_layout/admin.tsx

`/admin` page for superusers: guards access by fetching the current user, lists all users in a `DataTable` (marking the current user) and offers the AddUser dialog.

## Relationships

### Contains

- [[symbols/frontend/src/routes/_layout/admin.tsx/getUsersQueryOptions|getUsersQueryOptions]] (function, L12-18)
- [[symbols/frontend/src/routes/_layout/admin.tsx/Route|Route]] (variable, L20-37)
- [[symbols/frontend/src/routes/_layout/admin.tsx/UsersTableContent|UsersTableContent]] (component, L39-49)
- [[symbols/frontend/src/routes/_layout/admin.tsx/UsersTable|UsersTable]] (component, L51-57)
- [[symbols/frontend/src/routes/_layout/admin.tsx/Admin|Admin]] (component, L59-74)

### Part of

- [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/components/Admin/AddUser.tsx.md|frontend/src/components/Admin/AddUser.tsx]], [[files/frontend/src/components/Admin/columns.tsx.md|frontend/src/components/Admin/columns.tsx]], [[files/frontend/src/components/Common/DataTable.tsx.md|frontend/src/components/Common/DataTable.tsx]], [[files/frontend/src/components/Pending/PendingUsers.tsx.md|frontend/src/components/Pending/PendingUsers.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/react|react]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
