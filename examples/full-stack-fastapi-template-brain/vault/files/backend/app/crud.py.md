---
id: "file:backend/app/crud.py"
type: "file"
path: "backend/app/crud.py"
tags:
  - "neuroplex/file"
  - "items"
  - "persistence"
  - "users"
aliases:
  - "crud.py"
---

# backend/app/crud.py

Database helpers shared by routes, init code and tests: create/update users (hashing passwords on the way in), look users up by email, authenticate with constant-time behavior, and create items bound to an owner. Each write commits and refreshes immediately.

## Relationships

### Contains

- [[symbols/backend/app/crud.py/create_user|create_user]] (function, L10-17)
- [[symbols/backend/app/crud.py/update_user|update_user]] (function, L20-31)
- [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]] (function, L34-37)
- [[symbols/backend/app/crud.py/DUMMY_HASH|DUMMY_HASH]] (variable, L42-42)
- [[symbols/backend/app/crud.py/authenticate|authenticate]] (function, L45-60)
- [[symbols/backend/app/crud.py/create_item|create_item]] (function, L63-68)

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Imports: [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/sqlmodel|sqlmodel]], [[packages/typing|typing]], [[packages/uuid|uuid]]

### Used by

- Imported by: [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]], [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]
