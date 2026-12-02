---
id: "file:frontend/src/routes/recover-password.tsx"
type: "file"
path: "frontend/src/routes/recover-password.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "recover-password.tsx"
---

# frontend/src/routes/recover-password.tsx

`/recover-password` page: email form that calls `LoginService.recoverPassword` and shows a success toast (the backend answers the same whether or not the email exists).

## Relationships

### Contains

- `FormData` (type, L31-31)
- [[symbols/frontend/src/routes/recover-password.tsx/Route|Route]] (variable, L33-49)
- [[symbols/frontend/src/routes/recover-password.tsx/RecoverPassword|RecoverPassword]] (component, L51-130)

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/components/Common/AuthLayout.tsx.md|frontend/src/components/Common/AuthLayout.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[files/frontend/src/hooks/useCustomToast.ts.md|frontend/src/hooks/useCustomToast.ts]], [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]], [[packages/@hookform/resolvers|@hookform/resolvers]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/react-hook-form|react-hook-form]], [[packages/zod|zod]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
