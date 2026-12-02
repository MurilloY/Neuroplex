---
id: "symbol:backend/tests/utils/user.py#create_random_user"
type: "symbol"
kind: "function"
path: "backend/tests/utils/user.py"
lines: "22-27"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_random_user"
---

# create_random_user

**function** · lines 22-27 · in [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

Creates and returns a regular user with a random email and a random 32-letter password through `crud.create_user`.

## Relationships

### Part of

- [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]]

### Used by

- Called by: [[symbols/backend/tests/utils/item.py/create_random_item|create_random_item]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_permissions_error|test_get_existing_user_permissions_error]]
