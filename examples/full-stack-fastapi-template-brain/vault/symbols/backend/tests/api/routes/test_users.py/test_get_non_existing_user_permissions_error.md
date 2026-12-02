---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_non_existing_user_permissions_error"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "132-143"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_non_existing_user_permissions_error"
---

# test_get_non_existing_user_permissions_error

**function** · lines 132-143 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

A normal user reading an unknown ID also gets 403 (the privilege check happens before the 404).

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
