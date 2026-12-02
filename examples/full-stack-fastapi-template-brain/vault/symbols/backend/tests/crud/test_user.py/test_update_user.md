---
id: "symbol:backend/tests/crud/test_user.py#test_update_user"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "80-93"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_user"
---

# test_update_user

**function** · lines 80-93 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

`crud.update_user` with a new password stores a hash that verifies against it.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_lower_string`, `random_email`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/models.py/UserUpdate|UserUpdate]], [[symbols/backend/app/crud.py/update_user|update_user]], [[symbols/backend/app/core/security.py/verify_password|verify_password]]
