---
id: "symbol:backend/tests/crud/test_user.py#test_check_if_user_is_active_inactive"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "45-50"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_check_if_user_is_active_inactive"
---

# test_check_if_user_is_active_inactive

**function** · lines 45-50 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

A user created with `is_active=False` stays inactive.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
