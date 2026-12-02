---
id: "symbol:backend/app/utils.py#generate_new_account_email"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "87-102"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "generate_new_account_email"
---

# generate_new_account_email

**function** · lines 87-102 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Builds the welcome email sent when an admin creates a user, including the username, the plain password chosen by the admin and a link to the frontend (`new_account.html`).

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Uses

- Calls: [[symbols/backend/app/utils.py/render_email_template|render_email_template]], [[symbols/backend/app/utils.py/EmailData|EmailData]]

### Used by

- Called by: [[symbols/backend/app/api/routes/users.py/create_user|create_user]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 7)
