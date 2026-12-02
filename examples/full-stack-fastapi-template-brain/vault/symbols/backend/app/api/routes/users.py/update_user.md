---
id: "symbol:backend/app/api/routes/users.py#update_user"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "182-211"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_user"
---

# update_user

**route** · lines 182-211 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

PATCH `/users/{user_id}` (superuser only): 404 if the user does not exist, 409 on an email taken by someone else, then applies `UserUpdate` via `crud.update_user` (re-hashing a provided password).

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/crud.py/update_user|update_user]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUser.md|UsersService.updateUser]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user|test_update_user]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_not_exists|test_update_user_not_exists]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_email_exists|test_update_user_email_exists]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
