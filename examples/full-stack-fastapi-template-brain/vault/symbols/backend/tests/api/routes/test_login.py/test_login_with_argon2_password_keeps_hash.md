---
id: "symbol:backend/tests/api/routes/test_login.py#test_login_with_argon2_password_keeps_hash"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "165-191"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_login_with_argon2_password_keeps_hash"
---

# test_login_with_argon2_password_keeps_hash

**function** · lines 165-191 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

Logging in with an Argon2-hashed user leaves the stored hash unchanged.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]], [[symbols/backend/app/models.py/User|User]]
- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]
