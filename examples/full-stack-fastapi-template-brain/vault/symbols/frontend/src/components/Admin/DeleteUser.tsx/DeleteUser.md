---
id: "symbol:frontend/src/components/Admin/DeleteUser.tsx#DeleteUser"
type: "symbol"
kind: "component"
path: "frontend/src/components/Admin/DeleteUser.tsx"
lines: "27-93"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "DeleteUser"
---

# DeleteUser

**component** · lines 27-93 · in [[files/frontend/src/components/Admin/DeleteUser.tsx.md|frontend/src/components/Admin/DeleteUser.tsx]]

Dropdown item that opens a destructive confirmation dialog; on confirm calls `UsersService.deleteUser({ path: { user_id } })`, toasts, calls `onSuccess` and invalidates all queries (users and items).

## Relationships

### Part of

- [[files/frontend/src/components/Admin/DeleteUser.tsx.md|frontend/src/components/Admin/DeleteUser.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUser.md|UsersService.deleteUser]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
