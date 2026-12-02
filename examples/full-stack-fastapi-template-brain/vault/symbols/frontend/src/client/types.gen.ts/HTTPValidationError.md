---
id: "symbol:frontend/src/client/types.gen.ts#HTTPValidationError"
type: "symbol"
kind: "type"
path: "frontend/src/client/types.gen.ts"
lines: "40-45"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "HTTPValidationError"
---

# HTTPValidationError

**type** · lines 40-45 · in [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]

FastAPI's 422 error body: `detail` is a list of `ValidationError` entries. `frontend/src/utils.ts#handleError` reads the first entry's `msg` for toasts.

## Relationships

### Part of

- [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]
