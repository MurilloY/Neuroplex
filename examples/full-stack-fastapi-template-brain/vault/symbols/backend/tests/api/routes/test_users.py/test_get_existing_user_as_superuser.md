---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_existing_user_as_superuser"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "60-76"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_existing_user_as_superuser"
---

# test_get_existing_user_as_superuser

**function** · lines 60-76 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser can read any user by ID via GET `/users/{id}`.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
