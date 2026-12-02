---
id: "symbol:frontend/src/client/core/params.gen.ts#buildClientParams"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/params.gen.ts"
lines: "105-169"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "buildClientParams"
---

# buildClientParams

**function** · lines 105-169 · in [[files/frontend/src/client/core/params.gen.ts.md|frontend/src/client/core/params.gen.ts]]

Distributes positional/object SDK arguments into body, headers, path and query according to the field config (handling `$body_`/`$query_`... prefixes and `allowExtra`), then drops empty slots.

## Relationships

### Part of

- [[files/frontend/src/client/core/params.gen.ts.md|frontend/src/client/core/params.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/core/params.gen.ts/buildKeyMap|buildKeyMap]], `stripEmptySlots`
