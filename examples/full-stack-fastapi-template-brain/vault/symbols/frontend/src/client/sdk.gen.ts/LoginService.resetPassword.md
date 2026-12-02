---
id: "symbol:frontend/src/client/sdk.gen.ts#LoginService.resetPassword"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "72-82"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "LoginService.resetPassword"
---

# LoginService.resetPassword

**method** · lines 72-82 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/reset-password/` with a `NewPassword` body (`token` from the emailed link and `new_password`). Used by the reset-password page.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]

### Used by

- Called by: [[symbols/frontend/src/routes/reset-password.tsx/ResetPassword|ResetPassword]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 8)
