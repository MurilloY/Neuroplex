---
id: "symbol:backend/tests/api/routes/test_login.py#test_reset_password_invalid_token"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "113-126"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_reset_password_invalid_token"
---

# test_reset_password_invalid_token

**function** · lines 113-126 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

Posting an invalid token to `/reset-password/` returns 400 "Invalid token".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]
