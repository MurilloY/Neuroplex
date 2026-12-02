---
id: "symbol:backend/app/api/routes/users.py#create_user"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "54-78"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_user"
---

# create_user

**route** · lines 54-78 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

POST `/users/` (superuser only): rejects duplicate emails with 400, creates the user from `UserCreate` (flags included) and, when emails are enabled, sends the new-account email containing the chosen password.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/utils.py/generate_new_account_email|generate_new_account_email]], [[symbols/backend/app/utils.py/send_email|send_email]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_users.py/test_create_user_new_email|test_create_user_new_email]], [[symbols/frontend/src/client/sdk.gen.ts/UsersService.createUser.md|UsersService.createUser]], [[symbols/backend/tests/api/routes/test_users.py/test_create_user_existing_username|test_create_user_existing_username]], [[symbols/backend/tests/api/routes/test_users.py/test_create_user_by_normal_user|test_create_user_by_normal_user]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 4)
