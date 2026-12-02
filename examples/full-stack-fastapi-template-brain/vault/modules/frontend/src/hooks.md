---
id: "module:frontend/src/hooks"
type: "module"
path: "frontend/src/hooks"
tags:
  - "neuroplex/module"
  - "auth"
  - "hooks"
  - "react"
aliases:
  - "hooks"
---

# frontend/src/hooks

Shared React hooks for the frontend. `useAuth` is the central piece: it wraps the generated `LoginService`/`UsersService` calls in React Query for login, signup, logout and the current-user query, and owns the localStorage `access_token`. The others are small UI helpers (toasts, clipboard, mobile breakpoint) used by components and routes.

- Auth state is just the presence of `access_token` in localStorage; there is no refresh token. Expiry or revocation surfaces as a 401/403 from any query, which `main.tsx` handles by clearing the token and redirecting to `/login`.
- `isLoggedIn()` is used synchronously in route `beforeLoad` guards (`_layout`, `login`, `signup`, ...), while `useAuth().user` is the async React Query cache entry `["currentUser"]` that other components (sidebar, admin page, settings) read or invalidate.
- Error toasts use the pattern `onError: handleError.bind(showErrorToast)`.

## Relationships

### Contains

- [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]]
- [[files/frontend/src/hooks/useCopyToClipboard.ts.md|frontend/src/hooks/useCopyToClipboard.ts]]
- [[files/frontend/src/hooks/useCustomToast.ts.md|frontend/src/hooks/useCustomToast.ts]]
- [[files/frontend/src/hooks/useMobile.ts.md|frontend/src/hooks/useMobile.ts]]

### Part of

- [[modules/frontend/src|frontend/src]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/client|frontend/src/client]]

### Used by

- Depended on by: [[modules/frontend/src/components/Admin|frontend/src/components/Admin]], [[modules/frontend/src/components/Items|frontend/src/components/Items]], [[modules/frontend/src/components/Sidebar|frontend/src/components/Sidebar]], [[modules/frontend/src/components/UserSettings|frontend/src/components/UserSettings]], [[modules/frontend/src/routes|frontend/src/routes]], [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]
