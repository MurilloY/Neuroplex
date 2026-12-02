---
id: "symbol:backend/tests/api/routes/test_private.py#test_create_user"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_private.py"
lines: "8-26"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_user"
---

# test_create_user

**function** · lines 8-26 · in [[files/backend/tests/api/routes/test_private.py.md|backend/tests/api/routes/test_private.py]]

POSTs a user to `/private/users/` (no auth) and checks it exists in the database with the given email and full name. Requires the private router, i.e. `FASTAPI_ENV=development`.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_private.py.md|backend/tests/api/routes/test_private.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/private.py/create_user|create_user]]
