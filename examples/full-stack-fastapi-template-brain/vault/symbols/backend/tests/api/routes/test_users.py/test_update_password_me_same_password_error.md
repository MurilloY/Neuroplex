---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_password_me_same_password_error"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "300-316"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_password_me_same_password_error"
---

# test_update_password_me_same_password_error

**function** · lines 300-316 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Reusing the current password as the new one returns 400 "New password cannot be the same as the current one".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]
