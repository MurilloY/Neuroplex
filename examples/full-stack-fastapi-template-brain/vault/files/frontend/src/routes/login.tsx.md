---
id: "file:frontend/src/routes/login.tsx"
type: "file"
path: "frontend/src/routes/login.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "login.tsx"
---

# frontend/src/routes/login.tsx

`/login` page: email/password form validated with zod (valid email, password at least 8 chars) that submits through `useAuth().loginMutation`, with links to password recovery and signup.

## Relationships

### Contains

- `FormData` (type, L33-33)
- [[symbols/frontend/src/routes/login.tsx/Route|Route]] (variable, L35-51)
- [[symbols/frontend/src/routes/login.tsx/Login|Login]] (component, L53-142)

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/components/Common/AuthLayout.tsx.md|frontend/src/components/Common/AuthLayout.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[packages/@hookform/resolvers|@hookform/resolvers]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/react-hook-form|react-hook-form]], [[packages/zod|zod]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
