---
id: "symbol:backend/tests/api/routes/test_login.py#test_login_with_bcrypt_password_upgrades_to_argon2"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "129-162"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_login_with_bcrypt_password_upgrades_to_argon2"
---

# test_login_with_bcrypt_password_upgrades_to_argon2

**function** · lines 129-162 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

Stores a legacy bcrypt hash directly, logs in through the API, and asserts the stored hash was rewritten as `$argon2...` and needs no further update.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/User|User]], [[symbols/backend/app/core/security.py/verify_password|verify_password]]
- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]
