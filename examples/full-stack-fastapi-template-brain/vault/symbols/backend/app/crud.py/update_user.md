---
id: "symbol:backend/app/crud.py#update_user"
type: "symbol"
kind: "function"
path: "backend/app/crud.py"
lines: "20-31"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_user"
---

# update_user

**function** · lines 20-31 · in [[files/backend/app/crud.py.md|backend/app/crud.py]]

Applies only the fields actually set on a `UserUpdate` to an existing user (`exclude_unset`), hashing `password` into `hashed_password` if present, then commits. Used by admin edits and the reset-password route.

## Relationships

### Part of

- [[files/backend/app/crud.py.md|backend/app/crud.py]]

### Uses

- Calls: [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]]

### Used by

- Called by: [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]], [[symbols/backend/tests/crud/test_user.py/test_update_user|test_update_user]], [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]], [[symbols/backend/app/api/routes/users.py/update_user|update_user]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 11)
