---
id: "symbol:backend/app/core/security.py#create_access_token"
type: "symbol"
kind: "function"
path: "backend/app/core/security.py"
lines: "22-26"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_access_token"
---

# create_access_token

**function** · lines 22-26 · in [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

Signs an HS256 JWT with `SECRET_KEY` containing `sub` (the user id as a string) and `exp` = now + `expires_delta`; returned by the login endpoint as the bearer token.

## Relationships

### Part of

- [[files/backend/app/core/security.py.md|backend/app/core/security.py]]

### Used by

- Called by: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]

### Flows

- [[flows/log-in|Log in]] (step 8)
