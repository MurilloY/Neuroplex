---
id: "symbol:backend/app/utils.py#generate_password_reset_token"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "105-115"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "generate_password_reset_token"
---

# generate_password_reset_token

**function** · lines 105-115 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Signs an HS256 JWT with `SECRET_KEY` whose `sub` is the email, valid from now for `EMAIL_RESET_TOKEN_EXPIRE_HOURS` (48 h by default).

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Used by

- Called by: [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]], [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 4)
