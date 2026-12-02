---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.createUser"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "119-130"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.createUser"
---

# UsersService.createUser

**method** · lines 119-130 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/users/` with a `UserCreate` body (superuser only); the backend also emails the new account details when SMTP is configured. Used by the admin AddUser dialog.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/create_user|create_user]]

### Used by

- Called by: [[symbols/frontend/src/components/Admin/AddUser.tsx/AddUser|AddUser]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 2)
