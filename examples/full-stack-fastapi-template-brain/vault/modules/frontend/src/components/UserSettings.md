---
id: "module:frontend/src/components/UserSettings"
type: "module"
path: "frontend/src/components/UserSettings"
tags:
  - "neuroplex/module"
  - "profile"
  - "settings"
  - "users"
aliases:
  - "UserSettings"
---

# frontend/src/components/UserSettings

The tabs of the `/settings` page for the logged-in user: view/edit profile (name, email), change password, and delete the account. They call the self-service `/users/me` endpoints through `UsersService` and refresh or clear the cached current user afterwards.

## Relationships

### Contains

- [[files/frontend/src/components/UserSettings/ChangePassword.tsx.md|frontend/src/components/UserSettings/ChangePassword.tsx]]
- [[files/frontend/src/components/UserSettings/DeleteAccount.tsx.md|frontend/src/components/UserSettings/DeleteAccount.tsx]]
- [[files/frontend/src/components/UserSettings/DeleteConfirmation.tsx.md|frontend/src/components/UserSettings/DeleteConfirmation.tsx]]
- [[files/frontend/src/components/UserSettings/UserInformation.tsx.md|frontend/src/components/UserSettings/UserInformation.tsx]]

### Part of

- [[modules/frontend/src/components|frontend/src/components]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/hooks|frontend/src/hooks]], [[modules/frontend/src/lib|frontend/src/lib]]

### Used by

- Depended on by: [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
