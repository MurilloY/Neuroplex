---
id: "symbol:backend/app/core/security.py#get_password_hash"
type: "symbol"
kind: "function"
path: "backend/app/core/security.py"
lines: "35-36"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_password_hash"
---

# get_password_hash

**function** · lines 35-36 · in [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

Hashes a plain password with the pwdlib `PasswordHash` (Argon2 by default); used whenever a password is created or changed.

## Relationships

### Part of

- [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

### Used by

- Called by: [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/crud.py/update_user|update_user]], [[symbols/backend/app/api/routes/private.py/create_user|create_user]], [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_argon2_password_keeps_hash|test_login_with_argon2_password_keeps_hash]]

### Flows

- [[flows/sign-up|Sign up]] (step 7)
- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 12)
