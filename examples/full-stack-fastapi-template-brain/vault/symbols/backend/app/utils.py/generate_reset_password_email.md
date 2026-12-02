---
id: "symbol:backend/app/utils.py#generate_reset_password_email"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "70-84"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "generate_reset_password_email"
---

# generate_reset_password_email

**function** · lines 70-84 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Builds the password-recovery email: a link to `{FRONTEND_HOST}/reset-password?token=...` and the token validity in hours, rendered from `reset_password.html`.

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Uses

- Calls: [[symbols/backend/app/utils.py/render_email_template|render_email_template]], [[symbols/backend/app/utils.py/EmailData|EmailData]]

### Used by

- Called by: [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]], [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]]

### Concepts

- [[concepts/password-recovery|Password recovery]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 5)
