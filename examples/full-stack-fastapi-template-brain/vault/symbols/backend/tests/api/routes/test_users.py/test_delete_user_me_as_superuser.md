---
id: "symbol:backend/tests/api/routes/test_users.py#test_delete_user_me_as_superuser"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "451-460"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_delete_user_me_as_superuser"
---

# test_delete_user_me_as_superuser

**function** · lines 451-460 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

The superuser calling DELETE `/users/me` gets 403 "Super users are not allowed to delete themselves".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]]
