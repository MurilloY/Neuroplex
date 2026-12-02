---
id: "symbol:frontend/src/client/sdk.gen.ts#UtilsService.healthCheck"
type: "symbol"
kind: "method"
path: "frontend/src/client/sdk.gen.ts"
lines: "278-284"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UtilsService.healthCheck"
---

# UtilsService.healthCheck

**method** · lines 278-284 · in [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

GET `/api/v1/utils/health-check/`, unauthenticated; returns `true` when the API is up (also used by Docker health checks).

## Relationships

### Part of

- [[symbols/frontend/src/client/sdk.gen.ts/UtilsService|UtilsService]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/utils.py/health_check|health_check]]
