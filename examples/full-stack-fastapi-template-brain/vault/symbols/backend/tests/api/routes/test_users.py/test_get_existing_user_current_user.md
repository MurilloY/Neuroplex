---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_existing_user_current_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "90-114"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_existing_user_current_user"
---

# test_get_existing_user_current_user

**function** · lines 90-114 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A normal user can read their own record by ID.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]
- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]], [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
