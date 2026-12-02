---
id: "file:frontend/src/hooks/useAuth.ts"
type: "file"
path: "frontend/src/hooks/useAuth.ts"
tags:
  - "neuroplex/file"
aliases:
  - "useAuth.ts"
---

# frontend/src/hooks/useAuth.ts

Authentication hook and the `isLoggedIn` helper (true when `access_token` is present in localStorage, used by route guards in `beforeLoad`). Keeps the JWT in localStorage and exposes login/signup mutations, logout and the current user.

## Relationships

### Contains

- [[symbols/frontend/src/hooks/useAuth.ts/isLoggedIn|isLoggedIn]] (function, L14-16)
- [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]] (function, L18-67)

### Part of

- [[modules/frontend/src/hooks|frontend/src/hooks]]

### Uses

- Imports: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/hooks/useCustomToast.ts.md|frontend/src/hooks/useCustomToast.ts]], [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]], [[packages/@tanstack/react-query|@tanstack/react-query]], [[packages/@tanstack/react-router|@tanstack/react-router]]

### Used by

- Imported by: [[files/frontend/src/components/Admin/UserActionsMenu.tsx.md|frontend/src/components/Admin/UserActionsMenu.tsx]], [[files/frontend/src/components/Sidebar/AppSidebar.tsx.md|frontend/src/components/Sidebar/AppSidebar.tsx]], [[files/frontend/src/components/Sidebar/User.tsx.md|frontend/src/components/Sidebar/User.tsx]], [[files/frontend/src/components/UserSettings/DeleteConfirmation.tsx.md|frontend/src/components/UserSettings/DeleteConfirmation.tsx]], [[files/frontend/src/components/UserSettings/UserInformation.tsx.md|frontend/src/components/UserSettings/UserInformation.tsx]], [[files/frontend/src/routes/_layout.tsx.md|frontend/src/routes/_layout.tsx]], [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]], [[files/frontend/src/routes/_layout/index.tsx.md|frontend/src/routes/_layout/index.tsx]], [[files/frontend/src/routes/_layout/settings.tsx.md|frontend/src/routes/_layout/settings.tsx]], [[files/frontend/src/routes/login.tsx.md|frontend/src/routes/login.tsx]], [[files/frontend/src/routes/recover-password.tsx.md|frontend/src/routes/recover-password.tsx]], [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]], [[files/frontend/src/routes/signup.tsx.md|frontend/src/routes/signup.tsx]]

### Concepts

- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]
