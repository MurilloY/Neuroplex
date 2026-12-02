---
id: "symbol:backend/app/api/routes/login.py#test_token"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/login.py"
lines: "45-50"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_token"
---

# test_token

**route** · lines 45-50 · in [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

POST `/login/test-token`: returns the `UserPublic` resolved from the bearer token, to check that a token is valid.

## Relationships

### Part of

- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_login.py/test_use_access_token|test_use_access_token]], [[symbols/frontend/src/client/sdk.gen.ts/LoginService.testToken.md|LoginService.testToken]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
