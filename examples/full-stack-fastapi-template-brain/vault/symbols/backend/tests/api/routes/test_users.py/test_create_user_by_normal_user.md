---
id: "symbol:backend/tests/api/routes/test_users.py#test_create_user_by_normal_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "165-176"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_user_by_normal_user"
---

# test_create_user_by_normal_user

**function** · lines 165-176 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A normal user calling POST `/users/` gets 403.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/create_user|create_user]]
