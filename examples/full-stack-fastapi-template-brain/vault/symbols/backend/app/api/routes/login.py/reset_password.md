---
id: "symbol:backend/app/api/routes/login.py#reset_password"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/login.py"
lines: "77-97"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "reset_password"
---

# reset_password

**route** · lines 77-97 · in [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

POST `/reset-password/`: verifies the reset JWT in `NewPassword.token`, loads the user by the email inside it, rejects invalid tokens and unknown users (same "Invalid token" error) and inactive users, then saves the new hashed password via `crud.update_user`.

## Relationships

### Part of

- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

### Uses

- Calls: [[symbols/backend/app/utils.py/verify_password_reset_token|verify_password_reset_token]], [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/models.py/UserUpdate|UserUpdate]], [[symbols/backend/app/crud.py/update_user|update_user]], [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/LoginService.resetPassword.md|LoginService.resetPassword]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password_invalid_token|test_reset_password_invalid_token]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 9)
