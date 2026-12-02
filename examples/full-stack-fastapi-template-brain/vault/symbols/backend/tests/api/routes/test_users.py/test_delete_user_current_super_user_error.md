---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_current_super_user_error"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "493-505"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_current_super_user_error"
---

# test_delete_user_current_super_user_error

**function** · lines 493-505 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser deleting their own ID via `/users/{id}` gets 403.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]]
