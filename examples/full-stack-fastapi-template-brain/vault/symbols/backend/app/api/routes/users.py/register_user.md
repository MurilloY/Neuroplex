---
id: "symbol:backend/app/api/routes/users.py#register_user"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "146-159"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "register_user"
---

# register_user

**route** · lines 146-159 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

POST `/users/signup` (public): rejects existing emails with 400, converts `UserRegister` to `UserCreate` (so `is_superuser` stays false) and creates the user. No email is sent and no token is returned; the user logs in afterwards.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/crud.py/create_user|create_user]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.registerUser.md|UsersService.registerUser]], [[symbols/backend/tests/api/routes/test_users.py/test_register_user|test_register_user]], [[symbols/backend/tests/api/routes/test_users.py/test_register_user_already_exists_error|test_register_user_already_exists_error]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/sign-up|Sign up]] (step 4)
