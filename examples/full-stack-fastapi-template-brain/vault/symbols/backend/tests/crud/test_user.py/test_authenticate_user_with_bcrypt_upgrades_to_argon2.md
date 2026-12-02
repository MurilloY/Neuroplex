---
id: "symbol:backend/tests/crud/test_user.py#test_authenticate_user_with_bcrypt_upgrades_to_argon2"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "96-130"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_authenticate_user_with_bcrypt_upgrades_to_argon2"
---

# test_authenticate_user_with_bcrypt_upgrades_to_argon2

**function** · lines 96-130 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

A user stored with a bcrypt hash is authenticated by `crud.authenticate` and the hash is upgraded to Argon2 in the database.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/User|User]], [[symbols/backend/app/crud.py/authenticate|authenticate]], [[symbols/backend/app/core/security.py/verify_password|verify_password]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]
