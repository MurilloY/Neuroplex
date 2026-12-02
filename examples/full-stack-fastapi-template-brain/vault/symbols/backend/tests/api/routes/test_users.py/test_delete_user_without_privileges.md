---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_without_privileges"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "508-521"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_without_privileges"
---

# test_delete_user_without_privileges

**function** · lines 508-521 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A normal user calling DELETE `/users/{id}` gets 403 "The user doesn't have enough privileges".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]]
