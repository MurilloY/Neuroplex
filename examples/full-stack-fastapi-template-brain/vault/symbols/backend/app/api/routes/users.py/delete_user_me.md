---
id: "symbol:backend/app/api/routes/users.py#delete_user_me"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "132-143"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "delete_user_me"
---

# delete_user_me

**route** · lines 132-143 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

DELETE `/users/me`: deletes the caller's account (their items go with it through the cascade); superusers get 403 so the system cannot lose its admin this way.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUserMe.md|UsersService.deleteUserMe]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me|test_delete_user_me]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me_as_superuser|test_delete_user_me_as_superuser]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/delete-own-account|Delete own account]] (step 6)
