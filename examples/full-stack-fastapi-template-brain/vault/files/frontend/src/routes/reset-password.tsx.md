---
id: "file:frontend/src/routes/reset-password.tsx"
type: "file"
path: "frontend/src/routes/reset-password.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "reset-password.tsx"
---

# frontend/src/routes/reset-password.tsx

`/reset-password?token=...` page opened from the recovery email: validates the `token` search param, asks for the new password twice and calls `LoginService.resetPassword`.

## Relationships

### Contains

- `FormData` (type, L47-47)
- [[symbols/frontend/src/routes/reset-password.tsx/Route|Route]] (variable, L49-67)
- [[symbols/frontend/src/routes/reset-password.tsx/ResetPassword|ResetPassword]] (component, L69-166)

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/components/Common/AuthLayout.tsx.md|frontend/src/components/Common/AuthLayout.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[files/frontend/src/hooks/useCustomToast.ts.md|frontend/src/hooks/useCustomToast.ts]], [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]], [[packages/@hookform/resolvers|@hookform/resolvers]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/react-hook-form|react-hook-form]], [[packages/zod|zod]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
