---
id: "symbol:backend/tests/api/routes/test_users.py#test_create_user_existing_username"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "146-162"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_user_existing_username"
---

# test_create_user_existing_username

**function** · lines 146-162 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser creating a user with an existing email gets 400.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/create_user|create_user]]
