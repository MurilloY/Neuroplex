---
id: "symbol:backend/app/api/routes/users.py#delete_user"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "214-232"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "delete_user"
---

# delete_user

**route** · lines 214-232 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

DELETE `/users/{user_id}` (superuser only): 404 if missing, 403 if the superuser targets themself; bulk-deletes the user's items and then the user in one commit.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUser.md|UsersService.deleteUser]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_super_user|test_delete_user_super_user]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_not_found|test_delete_user_not_found]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_current_super_user_error|test_delete_user_current_super_user_error]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_without_privileges|test_delete_user_without_privileges]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
