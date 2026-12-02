---
id: "symbol:frontend/src/client/core/utils.gen.ts#defaultPathSerializer"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/utils.gen.ts"
lines: "18-83"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "defaultPathSerializer"
---

# defaultPathSerializer

**function** · lines 18-83 · in [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

Replaces `{param}` placeholders (with `*`, `.` and `;` modifiers for explode/label/matrix) in a URL template with URL-encoded values; e.g. `/api/v1/items/{id}`.

## Relationships

### Part of

- [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializeArrayParam|serializeArrayParam]], [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializeObjectParam|serializeObjectParam]], [[symbols/frontend/src/client/core/pathSerializer.gen.ts/serializePrimitiveParam (2)|serializePrimitiveParam]]

### Used by

- Called by: [[symbols/frontend/src/client/core/utils.gen.ts/getUrl|getUrl]]
