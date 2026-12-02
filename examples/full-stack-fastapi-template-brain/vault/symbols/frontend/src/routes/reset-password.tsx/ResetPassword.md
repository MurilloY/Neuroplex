---
id: "symbol:frontend/src/routes/reset-password.tsx#ResetPassword"
type: "symbol"
kind: "component"
path: "frontend/src/routes/reset-password.tsx"
lines: "69-166"
tags:
  - "neuroplex/symbol"
aliases:
  - "ResetPassword"
---

# ResetPassword

**component** · lines 69-166 · in [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]

New-password form (min 8 chars, must match confirmation) that sends `{ new_password, token }` to `LoginService.resetPassword`, then toasts success and navigates to `/login`; invalid or expired tokens surface as an error toast.

## Relationships

### Part of

- [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/LoginService.resetPassword.md|LoginService.resetPassword]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 7)
