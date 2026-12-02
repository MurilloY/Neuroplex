---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_user_not_exists"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "384-394"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_user_not_exists"
---

# test_update_user_not_exists

**function** · lines 384-394 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser PATCH on an unknown user ID returns 404 "The user with this id does not exist in the system".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user|update_user]]
