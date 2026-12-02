---
id: "symbol:frontend/src/components/UserSettings/ChangePassword.tsx#ChangePassword"
type: "symbol"
kind: "component"
path: "frontend/src/components/UserSettings/ChangePassword.tsx"
lines: "41-144"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ChangePassword"
---

# ChangePassword

**component** · lines 41-144 · in [[files/frontend/src/components/UserSettings/ChangePassword.tsx.md|frontend/src/components/UserSettings/ChangePassword.tsx]]

Validates on submit (all fields >= 8 chars, new must match confirmation) and calls `UsersService.updatePasswordMe` (`PATCH /users/me/password`); errors like "Incorrect password" or reusing the current password come back from the API as toasts.

## Relationships

### Part of

- [[files/frontend/src/components/UserSettings/ChangePassword.tsx.md|frontend/src/components/UserSettings/ChangePassword.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updatePasswordMe.md|UsersService.updatePasswordMe]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
