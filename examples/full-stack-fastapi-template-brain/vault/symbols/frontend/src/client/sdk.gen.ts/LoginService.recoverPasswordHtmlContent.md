---
id: "symbol:frontend/src/client/sdk.gen.ts#LoginService.recoverPasswordHtmlContent"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "89-96"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "LoginService.recoverPasswordHtmlContent"
---

# LoginService.recoverPasswordHtmlContent

**method** · lines 89-96 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/password-recovery-html-content/{email}` (superuser bearer token): returns the rendered recovery email HTML instead of sending it, for debugging templates.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]]
