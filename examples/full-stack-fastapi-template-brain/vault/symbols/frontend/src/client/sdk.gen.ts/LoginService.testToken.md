---
id: "symbol:frontend/src/client/sdk.gen.ts#LoginService.testToken"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "45-52"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "LoginService.testToken"
---

# LoginService.testToken

**method** · lines 45-52 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/login/test-token` with the bearer token; returns the `UserPublic` for that token. Not used by the UI, handy to validate a token.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/test_token|test_token]]
