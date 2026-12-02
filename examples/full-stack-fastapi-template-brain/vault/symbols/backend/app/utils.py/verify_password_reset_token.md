---
id: "symbol:backend/app/utils.py#verify_password_reset_token"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "118-125"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "verify_password_reset_token"
---

# verify_password_reset_token

**function** · lines 118-125 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Decodes a reset JWT and returns the email in `sub`, or None if the signature is invalid or it expired.

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Used by

- Called by: [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 10)
