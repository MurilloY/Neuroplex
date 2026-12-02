---
id: "symbol:frontend/src/components/UserSettings/UserInformation.tsx#UserInformation"
type: "symbol"
kind: "component"
path: "frontend/src/components/UserSettings/UserInformation.tsx"
lines: "31-169"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UserInformation"
---

# UserInformation

**component** · lines 31-169 · in [[files/frontend/src/components/UserSettings/UserInformation.tsx.md|frontend/src/components/UserSettings/UserInformation.tsx]]

Read-only view of full name and email that switches to an edit form; on save sends only the changed fields as `UserUpdateMe` to `UsersService.updateUserMe` (409 if the email is taken), toasts, leaves edit mode and invalidates all queries so the sidebar and greeting update.

## Relationships

### Part of

- [[files/frontend/src/components/UserSettings/UserInformation.tsx.md|frontend/src/components/UserSettings/UserInformation.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUserMe.md|UsersService.updateUserMe]], `cn`

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
