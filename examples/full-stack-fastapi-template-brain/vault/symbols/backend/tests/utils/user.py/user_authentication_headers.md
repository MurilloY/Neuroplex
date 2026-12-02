---
id: "symbol:backend/tests/utils/user.py#user_authentication_headers"
type: "symbol"
kind: "function"
path: "backend/tests/utils/user.py"
lines: "10-19"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "user_authentication_headers"
---

# user_authentication_headers

**function** · lines 10-19 · in [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

Posts the email/password form to `/api/v1/login/access-token` with the test client and returns `{"Authorization": "Bearer <token>"}`.

## Relationships

### Part of

- [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]

### Used by

- Called by: [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]]
