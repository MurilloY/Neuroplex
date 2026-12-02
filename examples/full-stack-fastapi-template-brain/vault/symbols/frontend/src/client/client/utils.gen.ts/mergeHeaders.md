---
id: "symbol:frontend/src/client/client/utils.gen.ts#mergeHeaders"
type: "symbol"
kind: "function"
path: "frontend/src/client/client/utils.gen.ts"
lines: "165-200"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "mergeHeaders"
---

# mergeHeaders

**function** · lines 165-200 · in [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

Merges header objects left to right: per-method axios keys are deep-merged, `null` deletes a header, arrays append values and other objects are JSON-stringified.

## Relationships

### Part of

- [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

### Used by

- Called by: [[symbols/frontend/src/client/client/client.gen.ts/createClient|createClient]], [[symbols/frontend/src/client/client/utils.gen.ts/mergeConfigs|mergeConfigs]]
