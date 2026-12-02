---
id: "symbol:backend/tests/api/routes/test_users.py#test_register_user_already_exists_error"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_users.py"
lines: "342-355"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_register_user_already_exists_error"
---

# test_register_user_already_exists_error

**function** · lines 342-355 · in [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

Signing up with an existing email returns 400 "The user with this email already exists in the system".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Uses

- Calls: `random_lower_string`
- HTTP requests to: [[symbols/backend/app/api/routes/users.py/register_user|register_user]]
