---
id: "symbol:backend/app/api/routes/utils.py#test_email"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/utils.py"
lines: "11-26"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_email"
---

# test_email

**route** · lines 11-26 · in [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

POST `/utils/test-email/?email_to=` (superuser only, status 201): renders and sends the test email template to check the SMTP configuration.

## Relationships

### Part of

- [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

### Uses

- Calls: [[symbols/backend/app/utils.py/generate_test_email|generate_test_email]], [[symbols/backend/app/utils.py/send_email|send_email]], [[symbols/backend/app/models.py/Message|Message]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UtilsService.testEmail.md|UtilsService.testEmail]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]
