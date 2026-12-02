---
id: "symbol:frontend/src/client/client/types.gen.ts#Config"
type: "symbol"
kind: "interface"
path: "frontend/src/client/client/types.gen.ts"
lines: "19-50"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Config"
---

# Config

**interface** · lines 19-50 · in [[files/frontend/src/client/client/types.gen.ts.md|frontend/src/client/client/types.gen.ts]]

Client configuration: axios create options minus auth/baseURL/headers/method, plus an optional axios instance, `baseURL`, typed headers, `throwOnError` and the core options (auth callback, serializers, validators).

## Relationships

### Part of

- [[files/frontend/src/client/client/types.gen.ts.md|frontend/src/client/client/types.gen.ts]]

### Uses

- Extends: [[symbols/frontend/src/client/core/types.gen.ts/Config|Config]]

### Used by

- Extended by: [[symbols/frontend/src/client/client/types.gen.ts/RequestOptions|RequestOptions]]
