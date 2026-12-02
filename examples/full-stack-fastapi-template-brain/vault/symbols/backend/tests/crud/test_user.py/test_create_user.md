---
id: "symbol:backend/tests/crud/test_user.py#test_create_user"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "11-17"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_user"
---

# test_create_user

**function** · lines 11-17 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

`crud.create_user` returns a user with the given email and a `hashed_password`.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
