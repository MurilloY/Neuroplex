---
id: "symbol:backend/tests/crud/test_user.py#test_check_if_user_is_superuser"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "53-58"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_check_if_user_is_superuser"
---

# test_check_if_user_is_superuser

**function** · lines 53-58 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

A user created with `is_superuser=True` is a superuser.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
