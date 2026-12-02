---
id: "file:frontend/src/client/client/utils.gen.ts"
type: "file"
path: "frontend/src/client/client/utils.gen.ts"
tags:
  - "neuroplex/file"
aliases:
  - "utils.gen.ts"
---

# frontend/src/client/client/utils.gen.ts

Helpers for the axios client: query-string serialization, injecting auth credentials into headers/query/cookies, URL building, and config/header merging that understands axios per-method header keys.

## Relationships

### Contains

- [[symbols/frontend/src/client/client/utils.gen.ts/createQuerySerializer|createQuerySerializer]] (function, L13-62)
- [[symbols/frontend/src/client/client/utils.gen.ts/checkForExistence|checkForExistence]] (function, L64-84)
- [[symbols/frontend/src/client/client/utils.gen.ts/setAuthParams|setAuthParams]] (function, L86-125)
- [[symbols/frontend/src/client/client/utils.gen.ts/buildUrl|buildUrl]] (function, L127-144)
- [[symbols/frontend/src/client/client/utils.gen.ts/mergeConfigs|mergeConfigs]] (function, L146-150)
- [[symbols/frontend/src/client/client/utils.gen.ts/axiosHeadersKeywords|axiosHeadersKeywords]] (variable, L155-163)
- [[symbols/frontend/src/client/client/utils.gen.ts/mergeHeaders|mergeHeaders]] (function, L165-200)
- [[symbols/frontend/src/client/client/utils.gen.ts/createConfig|createConfig]] (function, L202-206)

### Part of

- [[modules/frontend/src/client/client|frontend/src/client/client]]

### Uses

- Imports: [[files/frontend/src/client/client/types.gen.ts.md|frontend/src/client/client/types.gen.ts]], [[files/frontend/src/client/core/auth.gen.ts.md|frontend/src/client/core/auth.gen.ts]], [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]], [[files/frontend/src/client/core/pathSerializer.gen.ts.md|frontend/src/client/core/pathSerializer.gen.ts]], [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

### Used by

- Imported by: [[files/frontend/src/client/client/client.gen.ts.md|frontend/src/client/client/client.gen.ts]], [[files/frontend/src/client/client/index.ts.md|frontend/src/client/client/index.ts]]
