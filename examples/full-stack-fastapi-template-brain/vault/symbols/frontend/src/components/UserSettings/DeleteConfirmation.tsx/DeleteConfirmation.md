---
id: "symbol:frontend/src/components/UserSettings/DeleteConfirmation.tsx#DeleteConfirmation"
type: "symbol"
kind: "component"
path: "frontend/src/components/UserSettings/DeleteConfirmation.tsx"
lines: "21-80"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "DeleteConfirmation"
---

# DeleteConfirmation

**component** · lines 21-80 · in [[files/frontend/src/components/UserSettings/DeleteConfirmation.tsx.md|frontend/src/components/UserSettings/DeleteConfirmation.tsx]]

On confirm calls `UsersService.deleteUserMe` (`DELETE /users/me`), toasts success and runs `useAuth().logout()` (removes the token, goes to `/login`); invalidates `["currentUser"]`. For superusers the API answers 403, which the global handler treats as a logout.

## Relationships

### Part of

- [[files/frontend/src/components/UserSettings/DeleteConfirmation.tsx.md|frontend/src/components/UserSettings/DeleteConfirmation.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUserMe.md|UsersService.deleteUserMe]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/delete-own-account|Delete own account]] (step 3)
