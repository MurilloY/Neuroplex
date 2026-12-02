---
id: "symbol:backend/app/api/routes/users.py#read_user_me"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "124-129"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "read_user_me"
---

# read_user_me

**route** · lines 124-129 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_users.py/test_get_users_superuser_me|test_get_users_superuser_me]], [[symbols/backend/tests/api/routes/test_users.py/test_get_users_normal_user_me|test_get_users_normal_user_me]], [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 3)
- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 8)
