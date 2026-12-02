---
id: "symbol:frontend/tests/utils/privateApi.ts#createUser"
type: "symbol"
kind: "function"
path: "frontend/tests/utils/privateApi.ts"
lines: "10-26"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "createUser"
---

# createUser

**function** · lines 10-26 · in [[files/frontend/tests/utils/privateApi.ts.md|frontend/tests/utils/privateApi.ts]]

Creates a user via `POST /api/v1/private/users/` with the given email and password, full name "Test User" and `is_verified: true`, returning the created `UserPublic`.

## Relationships

### Part of

- [[files/frontend/tests/utils/privateApi.ts.md|frontend/tests/utils/privateApi.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/PrivateService.createUser.md|PrivateService.createUser]]
