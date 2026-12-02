---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_user_me_email_exists"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "282-297"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_user_me_email_exists"
---

# test_update_user_me_email_exists

**function** · lines 282-297 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Updating your email to one owned by another user returns 409 "User with this email already exists".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]]
