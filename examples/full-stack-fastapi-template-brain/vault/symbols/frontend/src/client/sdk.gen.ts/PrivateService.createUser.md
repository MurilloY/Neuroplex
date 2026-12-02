---
id: "symbol:frontend/src/client/sdk.gen.ts#PrivateService.createUser"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "373-383"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "PrivateService.createUser"
---

# PrivateService.createUser

**method** · lines 373-383 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

POST `/api/v1/private/users/` without auth to create a user directly; only available in development and used by Playwright test helpers to seed accounts.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/PrivateService|PrivateService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/private.py/create_user|create_user]]

### Used by

- Called by: [[symbols/frontend/tests/utils/privateApi.ts/createUser|createUser]]
