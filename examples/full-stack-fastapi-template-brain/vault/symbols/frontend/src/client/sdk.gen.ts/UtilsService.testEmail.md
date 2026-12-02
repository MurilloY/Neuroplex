---
id: "symbol:frontend/src/client/sdk.gen.ts#UtilsService.testEmail"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "266-273"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UtilsService.testEmail"
---

# UtilsService.testEmail

**method** · lines 266-273 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/utils/test-email/?email_to=...` (superuser only): sends the test email template to verify SMTP settings.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UtilsService|UtilsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/utils.py/test_email|test_email]]
