---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_password_me"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "224-264"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_password_me"
---

# test_update_password_me

**function** · lines 224-264 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser changes their password via PATCH `/users/me/password`, verifies the new hash, then changes it back so other tests keep working.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_lower_string`, [[symbols/backend/app/core/security.py/verify_password|verify_password]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]
