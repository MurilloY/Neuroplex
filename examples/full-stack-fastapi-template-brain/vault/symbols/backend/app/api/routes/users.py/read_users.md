---
id: "symbol:backend/app/api/routes/users.py#read_users"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/users.py"
lines: "32-51"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "read_users"
---

# read_users

**route** · lines 32-51 · in [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

GET `/users/?skip&limit` (superuser only): returns `UsersPublic`, newest first, with the total user count.

## Relationships

### Part of

- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/UsersPublic|UsersPublic]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUsers.md|UsersService.readUsers]], [[symbols/backend/tests/api/routes/test_users.py/test_retrieve_users|test_retrieve_users]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 9)
