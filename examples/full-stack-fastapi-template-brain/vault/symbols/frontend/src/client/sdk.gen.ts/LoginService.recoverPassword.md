---
id: "symbol:frontend/src/client/sdk.gen.ts#LoginService.recoverPassword"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "59-65"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "LoginService.recoverPassword"
---

# LoginService.recoverPassword

**method** · lines 59-65 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/password-recovery/{email}`: asks the backend to email a reset link. Always resolves with the same generic message whether or not the email exists. Used by the recover-password page.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]]

### Used by

- Called by: [[symbols/frontend/src/routes/recover-password.tsx/RecoverPassword|RecoverPassword]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 2)
