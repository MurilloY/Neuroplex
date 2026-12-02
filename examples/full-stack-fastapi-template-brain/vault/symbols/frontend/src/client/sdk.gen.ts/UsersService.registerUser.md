---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.registerUser"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "201-211"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.registerUser"
---

# UsersService.registerUser

**method** · lines 201-211 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/users/signup` with `UserRegister`, no auth required. Used by `useAuth`'s signup mutation.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/register_user|register_user]]

### Used by

- Called by: [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]

### Flows

- [[flows/sign-up|Sign up]] (step 3)
