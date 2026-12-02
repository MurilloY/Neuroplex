---
id: "symbol:backend/tests/api/routes/test_login.py#test_recovery_password_user_not_exits"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "67-79"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_recovery_password_user_not_exits"
---

# test_recovery_password_user_not_exits

**function** · lines 67-79 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

Requesting recovery for an unknown email still returns 200 with the same generic message, proving the anti-enumeration behavior.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]]
