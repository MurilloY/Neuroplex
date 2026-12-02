---
id: "symbol:frontend/src/components/Admin/EditUser.tsx#EditUser"
type: "symbol"
kind: "component"
path: "frontend/src/components/Admin/EditUser.tsx"
lines: "59-237"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "EditUser"
---

# EditUser

**component** · lines 59-237 · in [[files/frontend/src/components/Admin/EditUser.tsx.md|frontend/src/components/Admin/EditUser.tsx]]

Dropdown item opening a dialog to change email, full name, optional password (min 8, must match confirmation) and the superuser/active flags. Removes `confirm_password` and an empty password before calling `UsersService.updateUser`, then invalidates `["users"]`.

## Relationships

### Part of

- [[files/frontend/src/components/Admin/EditUser.tsx.md|frontend/src/components/Admin/EditUser.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUser.md|UsersService.updateUser]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
