---
id: "module:frontend/src/routes"
type: "module"
path: "frontend/src/routes"
tags:
  - "neuroplex/module"
  - "auth"
  - "pages"
  - "routing"
aliases:
  - "routes"
---

# frontend/src/routes

File-based TanStack Router pages. The root route provides the outlet, devtools and error/404 screens; public auth pages (`/login`, `/signup`, `/recover-password`, `/reset-password`) redirect logged-in users to `/`; `_layout.tsx` is the pathless, login-guarded shell (sidebar + footer) whose children live in the `_layout` submodule. Forms use react-hook-form with zod schemas mirroring the backend's validation and call the API through `useAuth` or the generated `LoginService`.

- Guards run in `beforeLoad` and only check whether a token exists in localStorage (`isLoggedIn`); token validity is enforced by the API (a 401/403 triggers the global logout in `main.tsx`).
- The admin page adds its own guard by calling `UsersService.readUserMe` and redirecting non-superusers.
- zod schemas duplicate backend constraints (email format, password >= 8) for instant feedback; the backend remains authoritative.
- `data-testid` attributes on inputs are used by the Playwright tests in `frontend/tests`.

## Relationships

### Contains

- [[files/frontend/src/routes/__root.tsx.md|frontend/src/routes/__root.tsx]]
- [[files/frontend/src/routes/_layout.tsx.md|frontend/src/routes/_layout.tsx]]
- [[files/frontend/src/routes/login.tsx.md|frontend/src/routes/login.tsx]]
- [[files/frontend/src/routes/recover-password.tsx.md|frontend/src/routes/recover-password.tsx]]
- [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]
- [[files/frontend/src/routes/signup.tsx.md|frontend/src/routes/signup.tsx]]
- [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Part of

- [[modules/frontend/src|frontend/src]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/components/Common|frontend/src/components/Common]], [[modules/frontend/src/components/Sidebar|frontend/src/components/Sidebar]], [[modules/frontend/src/hooks|frontend/src/hooks]]

### Used by

- Depended on by: [[modules/frontend/src|frontend/src]]

### Concepts

- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]
