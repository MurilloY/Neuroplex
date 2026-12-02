---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_me"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "420-448"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_me"
---

# test_delete_user_me

**function** · lines 420-448 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A freshly created user logs in, DELETEs `/users/me` and is gone from the database.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]], [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]]
