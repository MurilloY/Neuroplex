---
id: "file:backend/app/api/routes/login.py"
type: "file"
path: "backend/app/api/routes/login.py"
tags:
  - "neuroplex/file"
  - "auth"
  - "jwt"
  - "password-recovery"
aliases:
  - "login.py"
---

# backend/app/api/routes/login.py

Authentication router (tag `login`): OAuth2 password login returning a JWT, a token test endpoint, and the password-recovery flow (request email, reset with token, superuser-only HTML preview of the email).

## Relationships

### Contains

- [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]] (route, L23-42)
- [[symbols/backend/app/api/routes/login.py/test_token|test_token]] (route, L45-50)
- [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]] (route, L53-74)
- [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]] (route, L77-97)
- [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]] (route, L100-123)

### Part of

- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/core/__init__.py.md|backend/app/core/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[packages/datetime|datetime]], [[packages/fastapi|fastapi]], [[packages/typing|typing]]

### Used by

- Imported by: [[files/backend/app/api/main.py.md|backend/app/api/main.py]]
