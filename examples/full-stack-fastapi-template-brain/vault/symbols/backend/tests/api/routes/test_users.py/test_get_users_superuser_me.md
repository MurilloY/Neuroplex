---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_users_superuser_me"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "15-23"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_users_superuser_me"
---

# test_get_users_superuser_me

**function** · lines 15-23 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

GET `/users/me` with superuser headers returns an active superuser whose email is `FIRST_SUPERUSER`.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]
