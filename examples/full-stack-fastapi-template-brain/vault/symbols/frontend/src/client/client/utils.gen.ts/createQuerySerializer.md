---
id: "symbol:frontend/src/client/client/utils.gen.ts#createQuerySerializer"
type: "symbol"
kind: "function"
path: "frontend/src/client/client/utils.gen.ts"
lines: "13-62"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "createQuerySerializer"
---

# createQuerySerializer

**function** · lines 13-62 · in [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

Returns a function that turns a query object into a query string, skipping null/undefined, exploding arrays in `form` style and objects in `deepObject` style, with per-parameter overrides.

## Relationships

### Part of

- [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializeArrayParam|serializeArrayParam]], [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializeObjectParam|serializeObjectParam]], [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializePrimitiveParam (2)|serializePrimitiveParam]]

### Used by

- Called by: [[symbols/frontend/src/client/client/utils.gen.ts/buildUrl|buildUrl]]
