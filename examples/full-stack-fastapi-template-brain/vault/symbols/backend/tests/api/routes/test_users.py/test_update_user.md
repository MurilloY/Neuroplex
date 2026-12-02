---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "358-381"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_user"
---

# test_update_user

**function** · lines 358-381 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser PATCHes another user's full name and the change is persisted.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user|update_user]]
