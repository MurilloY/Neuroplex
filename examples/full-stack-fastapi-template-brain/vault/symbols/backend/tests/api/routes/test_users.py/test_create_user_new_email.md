---
id: "symbol:backend/tests/api/routes/test_users.py#test_create_user_new_email"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "37-57"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_user_new_email"
---

# test_create_user_new_email

**function** · lines 37-57 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser creates a user via POST `/users/` with SMTP settings patched and `send_email` mocked; the user is persisted with that email.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/create_user|create_user]]
