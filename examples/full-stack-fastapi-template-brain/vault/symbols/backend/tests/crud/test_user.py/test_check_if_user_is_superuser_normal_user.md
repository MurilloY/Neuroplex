---
id: "symbol:backend/tests/crud/test_user.py#test_check_if_user_is_superuser_normal_user"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "61-66"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_check_if_user_is_superuser_normal_user"
---

# test_check_if_user_is_superuser_normal_user

**function** · lines 61-66 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

Users are not superusers by default.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
