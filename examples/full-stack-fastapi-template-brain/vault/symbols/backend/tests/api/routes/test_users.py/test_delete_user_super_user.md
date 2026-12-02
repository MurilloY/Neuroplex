---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_super_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "463-479"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_super_user"
---

# test_delete_user_super_user

**function** · lines 463-479 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser deletes another user via DELETE `/users/{id}` and the user no longer exists.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]]
