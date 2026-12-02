---
id: "symbol:backend/tests/api/routes/test_login.py#test_recovery_password"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "49-64"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_recovery_password"
---

# test_recovery_password

**function** · lines 49-64 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

With SMTP settings patched in, requesting recovery for the test user's email returns 200 and the generic "If that email is registered..." message.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]]
