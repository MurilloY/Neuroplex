---
id: "file:frontend/src/main.tsx"
type: "file"
path: "frontend/src/main.tsx"
tags:
  - "neuroplex/file"
  - "auth"
  - "bootstrap"
aliases:
  - "main.tsx"
---

# frontend/src/main.tsx

Frontend bootstrap: points the generated API `client` at `VITE_API_URL` with a bearer-token callback reading localStorage, creates the React Query client whose global `handleApiError` clears the token and hard-redirects to `/login` on any 401/403, builds the TanStack router from `routeTree` and renders it inside the theme provider (dark by default) with the sonner `Toaster`.

## Relationships

### Contains

- [[symbols/frontend/src/main.tsx/handleApiError|handleApiError]] (function, L22-30)

### Part of

- [[modules/frontend/src|frontend/src]]

### Uses

- Imports: [[files/frontend/src/client/client.gen.ts.md|frontend/src/client/client.gen.ts]], [[files/frontend/src/components/theme-provider.tsx.md|frontend/src/components/theme-provider.tsx]], [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/@tanstack/react-router|@tanstack/react-router]], [[packages/axios|axios]], [[packages/react|react]], [[packages/react-dom|react-dom]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
