---
id: "symbol:backend/app/api/routes/utils.py#health_check"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/utils.py"
lines: "29-31"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "health_check"
---

# health_check

**route** · lines 29-31 · in [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

GET `/utils/health-check/`: unauthenticated async endpoint returning `true`, used by the Docker Compose health check of the backend container.

## Relationships

### Part of

- [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

### Used by

- Requested over HTTP by: [[symbols/frontend/src/client/sdk.gen.ts/UtilsService.healthCheck.md|UtilsService.healthCheck]]
