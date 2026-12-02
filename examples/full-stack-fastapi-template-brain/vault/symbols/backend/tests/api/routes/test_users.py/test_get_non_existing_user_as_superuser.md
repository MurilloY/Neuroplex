---
id: "symbol:backend/tests/api/routes/test_users.py#test_get_non_existing_user_as_superuser"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "79-87"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_non_existing_user_as_superuser"
---

# test_get_non_existing_user_as_superuser

**function** · lines 79-87 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser reading an unknown user ID gets 404 "User not found".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
