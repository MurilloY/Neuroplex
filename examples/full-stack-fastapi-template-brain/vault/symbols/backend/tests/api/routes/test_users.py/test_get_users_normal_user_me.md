---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_users_normal_user_me"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "26-34"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_users_normal_user_me"
---

# test_get_users_normal_user_me

**function** · lines 26-34 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

GET `/users/me` with normal-user headers returns `EMAIL_TEST_USER`, active and not superuser.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]
