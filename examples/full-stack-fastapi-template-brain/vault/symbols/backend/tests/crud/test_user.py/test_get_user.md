---
id: "symbol:backend/tests/crud/test_user.py#test_get_user"
type: "symbol"
kind: "function"
path: "backend/tests/crud/test_user.py"
lines: "69-77"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_get_user"
---

# test_get_user

**function** · lines 69-77 · in [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

`session.get(User, id)` returns the same user that was created.

## Relationships

### Part of

- [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Uses

- Calls: `random_lower_string`, `random_email`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]
