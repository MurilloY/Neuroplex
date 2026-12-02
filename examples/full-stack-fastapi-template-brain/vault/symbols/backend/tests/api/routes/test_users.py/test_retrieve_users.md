---
id: "symbol:backend/tests/api/routes/test_users.py#test_retrieve_users"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "179-198"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_retrieve_users"
---

# test_retrieve_users

**function** · lines 179-198 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

After creating two users, the superuser's GET `/users/` returns more than one user and a `count`.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_users|read_users]]
