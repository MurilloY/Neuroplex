---
id: "file:frontend/src/routes/signup.tsx"
type: "file"
path: "frontend/src/routes/signup.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "signup.tsx"
---

# frontend/src/routes/signup.tsx

`/signup` page: full name, email, password and confirmation form validated with zod, submitted through `useAuth().signUpMutation` without the confirmation field.

## Relationships

### Contains

- `FormData` (type, L40-40)
- [[symbols/frontend/src/routes/signup.tsx/Route|Route]] (variable, L42-58)
- [[symbols/frontend/src/routes/signup.tsx/SignUp|SignUp]] (component, L60-187)

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Imports: [[files/frontend/src/components/Common/AuthLayout.tsx.md|frontend/src/components/Common/AuthLayout.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[packages/@hookform/resolvers|@hookform/resolvers]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/react-hook-form|react-hook-form]], [[packages/zod|zod]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
