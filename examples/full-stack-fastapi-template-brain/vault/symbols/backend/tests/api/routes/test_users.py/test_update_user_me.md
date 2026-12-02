---
id: "symbol:backend/tests/api/routes/test_users.py#test_update_user_me"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "201-221"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_user_me"
---

# test_update_user_me

**function** · lines 201-221 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

PATCH `/users/me` changes the caller's full name and email, verified in the response and the database.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]]
