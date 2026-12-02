---
id: "symbol:backend/app/api/routes/login.py#recover_password_html_content"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/login.py"
lines: "100-123"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "recover_password_html_content"
---

# recover_password_html_content

**route** · lines 100-123 · in [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

POST `/password-recovery-html-content/{email}` (superuser only): generates a real reset token and returns the rendered recovery email as HTML instead of sending it, for previewing templates.

## Relationships

### Part of

- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]], [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPasswordHtmlContent.md|LoginService.recoverPasswordHtmlContent]]

### Concepts

- [[concepts/password-recovery|Password recovery]]
