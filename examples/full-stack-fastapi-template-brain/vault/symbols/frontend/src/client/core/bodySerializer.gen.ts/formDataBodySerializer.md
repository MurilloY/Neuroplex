---
id: "symbol:frontend/src/client/core/bodySerializer.gen.ts#formDataBodySerializer"
type: "symbol"
kind: "variable"
path: "frontend/src/client/core/bodySerializer.gen.ts"
lines: "41-58"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "formDataBodySerializer"
---

# formDataBodySerializer

**variable** · lines 41-58 · in [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]]

Serializes an object to multipart `FormData`: strings/Blobs as-is, Dates as ISO strings, other values as JSON; arrays become repeated keys and null/undefined are skipped.

## Relationships

### Part of

- [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]]

### Uses

- Calls: `serializeFormDataPair`
