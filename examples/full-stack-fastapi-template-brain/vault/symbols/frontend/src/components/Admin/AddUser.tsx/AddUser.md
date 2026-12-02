---
id: "symbol:frontend/src/components/Admin/AddUser.tsx#AddUser"
type: "symbol"
kind: "component"
path: "frontend/src/components/Admin/AddUser.tsx"
lines: "55-235"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "AddUser"
---

# AddUser

**component** · lines 55-235 · in [[files/frontend/src/components/Admin/AddUser.tsx.md|frontend/src/components/Admin/AddUser.tsx]]

Dialog component whose form requires a valid email, a password of at least 8 chars matching its confirmation, and has `is_superuser`/`is_active` checkboxes (both unchecked by default, so new users are inactive unless ticked). Submits to `UsersService.createUser`; on success toasts, resets and closes; always invalidates `["users"]`. The backend may email the credentials to the new user.

## Relationships

### Part of

- [[files/frontend/src/components/Admin/AddUser.tsx.md|frontend/src/components/Admin/AddUser.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.createUser.md|UsersService.createUser]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 1)
