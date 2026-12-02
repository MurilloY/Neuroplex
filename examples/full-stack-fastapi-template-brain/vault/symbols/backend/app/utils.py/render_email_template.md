---
id: "symbol:backend/app/utils.py#render_email_template"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "25-31"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "render_email_template"
---

# render_email_template

**function** · lines 25-31 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Reads an HTML file from `app/email-templates` (compiled from the react-email package) and renders it with Jinja2 using the given context.

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Used by

- Called by: [[symbols/backend/app/utils.py/generate_test_email|generate_test_email]], [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]], [[symbols/backend/app/utils.py/generate_new_account_email|generate_new_account_email]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 8)
