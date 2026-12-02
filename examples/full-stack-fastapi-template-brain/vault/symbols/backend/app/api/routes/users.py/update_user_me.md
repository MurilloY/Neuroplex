---
id: "symbol:backend/app/api/routes/users.py#update_user_me"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "81-100"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_user_me"
---

# update_user_me

**route** · lines 81-100 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

PATCH `/users/me`: updates the caller's `full_name`/`email` from `UserUpdateMe`, returning 409 if the new email belongs to another user.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUserMe.md|UsersService.updateUserMe]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_me|test_update_user_me]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_me_email_exists|test_update_user_me_email_exists]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
