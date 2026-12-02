---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_existing_user_permissions_error"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "117-129"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_existing_user_permissions_error"
---

# test_get_existing_user_permissions_error

**function** · lines 117-129 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A normal user reading another user's record gets 403 "The user doesn't have enough privileges".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/user.py/create_random_user|create_random_user]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
