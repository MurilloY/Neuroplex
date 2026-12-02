---
id: "symbol:backend/app/utils.py#generate_test_email"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "60-67"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "generate_test_email"
---

# generate_test_email

**function** · lines 60-67 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Builds the subject and HTML for the superuser-triggered test email from `test_email.html`.

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Uses

- Calls: [[symbols/backend/app/utils.py/render_email_template|render_email_template]], [[symbols/backend/app/utils.py/EmailData|EmailData]]

### Used by

- Called by: [[symbols/backend/app/api/routes/utils.py/test_email|test_email]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]
