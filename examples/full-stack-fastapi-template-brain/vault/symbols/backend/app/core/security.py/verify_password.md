---
id: "symbol:backend/app/core/security.py#verify_password"
type: "symbol"
kind: "function"
path: "backend/app/core/security.py"
lines: "29-32"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "verify_password"
---

# verify_password

**function** · lines 29-32 · in [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

Verifies a plain password against a stored hash with pwdlib's `verify_and_update`, returning `(is_valid, new_hash_or_None)` so callers can persist an upgraded hash (e.g. bcrypt to Argon2).

## Relationships

### Part of

- [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

### Used by

- Called by: [[symbols/backend/app/crud.py/authenticate|authenticate]], [[symbols/backend/tests/crud/test_user.py/test_update_user|test_update_user]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]], [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]], [[symbols/backend/tests/crud/test_user.py/test_authenticate_user_with_bcrypt_upgrades_to_argon2|test_authenticate_user_with_bcrypt_upgrades_to_argon2]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_bcrypt_password_upgrades_to_argon2|test_login_with_bcrypt_password_upgrades_to_argon2]], [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me|test_update_password_me]], [[symbols/backend/tests/api/routes/test_users.py/test_register_user|test_register_user]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]

### Flows

- [[flows/log-in|Log in]] (step 7)
