---
id: "symbol:backend/app/crud.py#authenticate"
type: "symbol"
kind: "function"
path: "backend/app/crud.py"
lines: "45-60"
tags:
  - "neuroplex/symbol"
  - "auth"
  - "exported"
  - "security"
aliases:
  - "authenticate"
---

# authenticate

**function** · lines 45-60 · in [[files/backend/app/crud.py.md|backend/app/crud.py]]

Checks email + password and returns the user or None. If the email is unknown it still verifies against `DUMMY_HASH` so timing does not reveal which emails exist; if pwdlib reports the stored hash needs upgrading (e.g. old bcrypt to Argon2) it saves the new hash.

## Relationships

### Part of

- [[files/backend/app/crud.py.md|backend/app/crud.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/core/security.py/verify_password|verify_password]]

### Used by

- Called by: [[symbols/backend/tests/crud/test_user.py/test_authenticate_user|test_authenticate_user]], [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]], [[symbols/backend/tests/crud/test_user.py/test_not_authenticate_user|test_not_authenticate_user]], [[symbols/backend/tests/crud/test_user.py/test_authenticate_user_with_bcrypt_upgrades_to_argon2|test_authenticate_user_with_bcrypt_upgrades_to_argon2]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]

### Flows

- [[flows/log-in|Log in]] (step 5)
