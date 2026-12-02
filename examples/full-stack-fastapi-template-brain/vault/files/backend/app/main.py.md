---
id: "file:backend/app/main.py"
type: "file"
path: "backend/app/main.py"
tags:
  - "neuroplex/file"
aliases:
  - "main.py"
---

# backend/app/main.py

ASGI entry point: creates the `FastAPI` app with the OpenAPI schema at `/api/v1/openapi.json`, names operations `<tag>-<route name>` (so the generated TS client gets clean method names like `ItemsService.readItems`), enables Sentry outside development, adds CORS for `settings.FRONTEND_HOST`, mounts `api_router` under `/api/v1`, and serves the built frontend from `app/frontend` at `/`.

## Relationships

### Contains

- `FRONTEND_DIR` (variable, L11-11)
- [[symbols/backend/app/main.py/custom_generate_unique_id|custom_generate_unique_id]] (function, L14-15)

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Imports: [[files/backend/app/api/main.py.md|backend/app/api/main.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[packages/fastapi|fastapi]], [[packages/pathlib|pathlib]], [[packages/sentry_sdk|sentry_sdk]], [[packages/starlette|starlette]]

### Used by

- Imported by: [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
