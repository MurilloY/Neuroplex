---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_password_me_incorrect_password"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "267-279"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_password_me_incorrect_password"
---

# test_update_password_me_incorrect_password

**function** · lines 267-279 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A wrong `current_password` returns 400 "Incorrect password".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_lower_string`
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]
