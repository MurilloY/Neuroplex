---
id: "file:backend/app/utils.py"
type: "file"
path: "backend/app/utils.py"
tags:
  - "neuroplex/file"
  - "email"
  - "password-recovery"
aliases:
  - "utils.py"
---

# backend/app/utils.py

Email and reset-token utilities: renders Jinja2 HTML templates from `app/email-templates`, sends mail over SMTP with the `emails` library using settings, builds the test/reset-password/new-account email contents, and creates/verifies the JWT used in password-reset links.

## Relationships

### Contains

- [[symbols/backend/app/utils.py/EmailData|EmailData]] (class, L19-22)
- [[symbols/backend/app/utils.py/render_email_template|render_email_template]] (function, L25-31)
- [[symbols/backend/app/utils.py/send_email|send_email]] (function, L34-57)
- [[symbols/backend/app/utils.py/generate_test_email|generate_test_email]] (function, L60-67)
- [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]] (function, L70-84)
- [[symbols/backend/app/utils.py/generate_new_account_email|generate_new_account_email]] (function, L87-102)
- [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]] (function, L105-115)
- [[symbols/backend/app/utils.py/verify_password_reset_token|verify_password_reset_token]] (function, L118-125)

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Imports: [[files/backend/app/core/__init__.py.md|backend/app/core/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[packages/dataclasses|dataclasses]], [[packages/datetime|datetime]], [[packages/emails|emails]], [[packages/jinja2|jinja2]], [[packages/jwt|jwt]], [[packages/logging|logging]], [[packages/pathlib|pathlib]], [[packages/typing|typing]]

### Used by

- Imported by: [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]], [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]
