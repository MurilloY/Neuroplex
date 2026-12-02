---
id: "symbol:backend/app/core/config.py#Settings.emails_enabled"
type: "symbol"
kind: "method"
path: "backend/app/core/config.py"
lines: "59-62"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Settings.emails_enabled"
---

# Settings.emails_enabled

**method** · lines 59-62 · in [[files/backend/app/core/config.py.md|backend/app/core/config.py]]

Computed flag that is True only when both `SMTP_HOST` and `EMAILS_FROM_EMAIL` are set; `send_email` asserts it and user creation checks it before sending the new-account email.

## Relationships

### Part of

- [[symbols/backend/app/core/config.py/Settings|Settings]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]
