---
id: "symbol:backend/tests/crud/test_user.py#test_not_authenticate_user"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "30-34"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_not_authenticate_user"
---

# test_not_authenticate_user

**function** · lines 30-34 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

`crud.authenticate` returns None for an unknown email.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/crud.py/authenticate|authenticate]]
