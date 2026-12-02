---
id: "symbol:frontend/src/client/types.gen.ts#loginRecoverPasswordErrors"
type: "symbol"
kind: "type"
path: "frontend/src/client/types.gen.ts"
lines: "398-403"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "loginRecoverPasswordErrors"
---

# loginRecoverPasswordErrors

**type** · lines 398-403 · in [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]

Error responses documented for POST `/api/v1/password-recovery/{email}`: only 422 with `HTTPValidationError` (FastAPI request validation); business errors like 400/403/404 are not in the schema.

## Relationships

### Part of

- [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]
