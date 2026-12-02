---
id: "symbol:backend/app/api/routes/private.py#create_user"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/private.py"
lines: "23-38"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_user"
---

# create_user

**route** · lines 23-38 · in [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]]

POST `/private/users/` (development only, no auth): creates a `User` with a hashed password directly, skipping duplicate-email checks and emails; used by end-to-end tests.

## Relationships

### Part of

- [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/User|User]], [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_private.py/test_create_user|test_create_user]], [[symbols/frontend/src/client/sdk.gen.ts/PrivateService.createUser.md|PrivateService.createUser]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
