---
id: "symbol:backend/tests/api/routes/test_users.py#test_register_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "319-339"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_register_user"
---

# test_register_user

**function** · lines 319-339 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Public POST `/users/signup` creates the user, verified in the response and the database.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/core/security.py/verify_password|verify_password]]
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/register_user|register_user]]
