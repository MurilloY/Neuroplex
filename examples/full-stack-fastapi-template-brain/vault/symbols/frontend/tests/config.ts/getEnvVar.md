---
id: "symbol:frontend/tests/config.ts#getEnvVar"
type: "symbol"
kind: "function"
path: "frontend/tests/config.ts"
lines: "10-16"
tags:
  - "neuroplex/symbol"
aliases:
  - "getEnvVar"
---

# getEnvVar

**function** · lines 10-16 · in [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]]

Returns `process.env[name]` or throws "Environment variable <name> is undefined", so missing test configuration fails fast.

## Relationships

### Part of

- [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]]

### Used by

- Called by: `firstSuperuser`, `firstSuperuserPassword`
