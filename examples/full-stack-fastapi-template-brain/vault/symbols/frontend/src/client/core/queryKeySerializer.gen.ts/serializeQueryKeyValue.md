---
id: "symbol:frontend/src/client/core/queryKeySerializer.gen.ts#serializeQueryKeyValue"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/queryKeySerializer.gen.ts"
lines: "83-117"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "serializeQueryKeyValue"
---

# serializeQueryKeyValue

**function** · lines 83-117 · in [[files/frontend/src/client/core/queryKeySerializer.gen.ts.md|frontend/src/client/core/queryKeySerializer.gen.ts]]

Normalizes any value (primitives, Dates, bigints, arrays, plain objects with sorted keys, URLSearchParams) into a stable `JsonValue` suitable for a query cache key.

## Relationships

### Part of

- [[files/frontend/src/client/core/queryKeySerializer.gen.ts.md|frontend/src/client/core/queryKeySerializer.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/core/queryKeySerializer.gen.ts/stringifyToJsonValue|stringifyToJsonValue]], [[symbols/frontend/src/client/core/queryKeySerializer.gen.ts/serializeSearchParams|serializeSearchParams]], `isPlainObject`
