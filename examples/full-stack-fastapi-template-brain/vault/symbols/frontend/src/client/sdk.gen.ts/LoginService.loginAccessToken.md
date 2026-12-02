---
id: "symbol:frontend/src/client/sdk.gen.ts#LoginService.loginAccessToken"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "27-38"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "LoginService.loginAccessToken"
---

# LoginService.loginAccessToken

**method** · lines 27-38 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/login/access-token` with an `application/x-www-form-urlencoded` OAuth2 form (`username` = email, `password`); returns a `Token` whose `access_token` the app stores in localStorage. Called by `useAuth`'s login mutation.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]

### Used by

- Called by: [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]

### Flows

- [[flows/log-in|Log in]] (step 3)
