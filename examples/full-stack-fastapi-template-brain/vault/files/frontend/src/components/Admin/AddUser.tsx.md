---
id: "file:frontend/src/components/Admin/AddUser.tsx"
type: "file"
path: "frontend/src/components/Admin/AddUser.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "AddUser.tsx"
---

# frontend/src/components/Admin/AddUser.tsx

"Add User" dialog with a zod-validated form (email, optional full name, password + confirmation, superuser and active checkboxes) that calls `UsersService.createUser`.

## Relationships

### Contains

- `FormData` (type, L53-53)
- [[symbols/frontend/src/components/Admin/AddUser.tsx/AddUser|AddUser]] (component, L55-235)

### Part of

- [[modules/frontend/src/components/Admin|frontend/src/components/Admin]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/hooks/useCustomToast.ts.md|frontend/src/hooks/useCustomToast.ts]], [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]], [[packages/@hookform/resolvers|@hookform/resolvers]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/lucide-react|lucide-react]], [[packages/react|react]], [[packages/react-hook-form|react-hook-form]], [[packages/zod|zod]]

### Used by

- Imported by: [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]
