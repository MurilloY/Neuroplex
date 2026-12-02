---
id: "symbol:frontend/src/routes/recover-password.tsx#RecoverPassword"
type: "symbol"
kind: "component"
path: "frontend/src/routes/recover-password.tsx"
lines: "51-130"
tags:
  - "neuroplex/symbol"
aliases:
  - "RecoverPassword"
---

# RecoverPassword

**component** · lines 51-130 · in [[files/frontend/src/routes/recover-password.tsx.md|frontend/src/routes/recover-password.tsx]]

Form that posts the email to `LoginService.recoverPassword` (path param), then shows "Password recovery email sent successfully" and resets the form.

## Relationships

### Part of

- [[files/frontend/src/routes/recover-password.tsx.md|frontend/src/routes/recover-password.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPassword.md|LoginService.recoverPassword]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 1)
