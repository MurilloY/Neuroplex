---
id: "symbol:backend/app/api/routes/users.py#read_user_by_id"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "162-179"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "read_user_by_id"
---

# read_user_by_id

**route** · lines 162-179 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

GET `/users/{user_id}`: returns the user if it is the caller; otherwise requires superuser (403) and returns 404 if not found.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_as_superuser|test_get_existing_user_as_superuser]], [[symbols/backend/tests/api/routes/test_users.py/test_get_non_existing_user_as_superuser|test_get_non_existing_user_as_superuser]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_current_user|test_get_existing_user_current_user]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_permissions_error|test_get_existing_user_permissions_error]], [[symbols/backend/tests/api/routes/test_users.py/test_get_non_existing_user_permissions_error|test_get_non_existing_user_permissions_error]], [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserById.md|UsersService.readUserById]]
