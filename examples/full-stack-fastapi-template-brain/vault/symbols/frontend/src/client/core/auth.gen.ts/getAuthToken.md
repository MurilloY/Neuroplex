---
id: "symbol:frontend/src/client/core/auth.gen.ts#getAuthToken"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/auth.gen.ts"
lines: "22-41"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "getAuthToken"
---

# getAuthToken

**function** · lines 22-41 · in [[files/frontend/src/client/core/auth.gen.ts.md|frontend/src/client/core/auth.gen.ts]]

Resolves the token from a static value or a (possibly async) callback; returns undefined for an empty token, `Bearer <token>` for bearer schemes, base64 `Basic ...` for basic, or the raw token otherwise.

## Relationships

### Part of

- [[files/frontend/src/client/core/auth.gen.ts.md|frontend/src/client/core/auth.gen.ts]]

### Used by

- Called by: [[symbols/frontend/src/client/client/utils.gen.ts/setAuthParams|setAuthParams]]
