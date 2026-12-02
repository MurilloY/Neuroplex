---
id: "symbol:frontend/src/client/client/utils.gen.ts#setAuthParams"
type: "symbol"
kind: "function"
path: "frontend/src/client/client/utils.gen.ts"
lines: "86-125"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "setAuthParams"
---

# setAuthParams

**function** · lines 86-125 · in [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

For each entry of an operation's `security`, resolves the token via `getAuthToken` (the app's localStorage callback) and puts it in a header (default `Authorization`), query parameter or cookie. Skips empty tokens, so unauthenticated users simply send no header.

## Relationships

### Part of

- [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/client/utils.gen.ts/checkForExistence|checkForExistence]], [[symbols/frontend/src/client/core/auth.gen.ts/getAuthToken|getAuthToken]]

### Used by

- Called by: [[symbols/frontend/src/client/client/client.gen.ts/createClient|createClient]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
