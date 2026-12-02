---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_not_found"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "482-490"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_not_found"
---

# test_delete_user_not_found

**function** · lines 482-490 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Superuser deleting an unknown user ID gets 404 "User not found".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]]
