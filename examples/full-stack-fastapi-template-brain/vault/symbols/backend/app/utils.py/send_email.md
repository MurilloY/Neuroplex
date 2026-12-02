---
id: "symbol:backend/app/utils.py#send_email"
type: "symbol"
kind: "function"
path: "backend/app/utils.py"
lines: "34-57"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "send_email"
---

# send_email

**function** · lines 34-57 · in [[files/backend/app/utils.py.md|backend/app/utils.py]]

Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must check it (or accept a failure) when SMTP is not configured.

## Relationships

### Part of

- [[files/backend/app/utils.py.md|backend/app/utils.py]]

### Used by

- Called by: [[symbols/backend/app/api/routes/utils.py/test_email|test_email]], [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]], [[symbols/backend/app/api/routes/users.py/create_user|create_user]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]

### Flows

- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]] (step 6)
- [[flows/admin-creates-a-user|Admin creates a user]] (step 9)
