---
id: "file:backend/tests/utils/user.py"
type: "file"
path: "backend/tests/utils/user.py"
tags:
  - "neuroplex/file"
aliases:
  - "user.py"
---

# backend/tests/utils/user.py

Helpers to create random users and to get bearer-token headers for a given user by logging in through the API.

## Relationships

### Contains

- [[symbols/backend/tests/utils/user.py/user_authentication_headers|user_authentication_headers]] (function, L10-19)
- [[symbols/backend/tests/utils/user.py/create_random_user|create_random_user]] (function, L22-27)
- [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]] (function, L30-49)

### Part of

- [[modules/backend/tests/utils|backend/tests/utils]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]], [[packages/fastapi|fastapi]], [[packages/sqlmodel|sqlmodel]]

### Used by

- Imported by: [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]], [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]]
