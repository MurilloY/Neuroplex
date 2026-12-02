---
id: "symbol:backend/app/api/routes/users.py#update_password_me"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "103-121"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_password_me"
---

# update_password_me

**route** · lines 103-121 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

PATCH `/users/me/password`: checks `current_password` (400 "Incorrect password"), refuses a new password equal to the current one, then stores the new hash.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/core/security.py/verify_password|verify_password]], [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]], [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updatePasswordMe.md|UsersService.updatePasswordMe]], [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me|test_update_password_me]], [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me_incorrect_password|test_update_password_me_incorrect_password]], [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me_same_password_error|test_update_password_me_same_password_error]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]
- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
