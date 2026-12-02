---
id: "symbol:frontend/src/client/core/utils.gen.ts#getValidRequestBody"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/utils.gen.ts"
lines: "113-140"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "getValidRequestBody"
---

# getValidRequestBody

**function** · lines 113-140 · in [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

Chooses what to send as the request body: the serialized body (or null for an empty one), a raw body when there is no serializer, or undefined when no body was given.

## Relationships

### Part of

- [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

### Used by

- Called by: [[symbols/frontend/src/client/client/client.gen.ts/createClient|createClient]]
