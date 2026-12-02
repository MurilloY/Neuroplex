---
id: "symbol:frontend/src/client/sdk.gen.ts#UsersService.readUserById"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "232-239"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UsersService.readUserById"
---

# UsersService.readUserById

**method** · lines 232-239 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

GET `/api/v1/users/{user_id}`; allowed for the user themself or a superuser. Not used by the UI.

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]]
