---
id: "symbol:backend/app/api/routes/login.py#recover_password"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/login.py"
lines: "53-74"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "recover_password"
---

# recover_password

**route** · lines 53-74 · in [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

POST `/password-recovery/{email}`: if a user with that email exists, signs a reset token and sends the reset-password email; always returns the same message so the endpoint cannot be used to discover registered emails.

## Relationships

### Part of

- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]], [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]], [[symbols/backend/app/utils.py/send_email|send_email]], [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_login.py/test_recovery_password|test_recovery_password]], [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPassword.md|LoginService.recoverPassword]], [[symbols/backend/tests/api/routes/test_login.py/test_recovery_password_user_not_exits|test_recovery_password_user_not_exits]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 3)
