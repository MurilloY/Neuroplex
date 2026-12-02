---
id: "module:frontend/src/client"
type: "module"
path: "frontend/src/client"
tags:
  - "neuroplex/module"
  - "api-client"
  - "generated"
  - "openapi"
aliases:
  - "client"
---

# frontend/src/client

Generated TypeScript API client for the FastAPI backend, produced by @hey-api/openapi-ts from the backend's OpenAPI schema (`scripts/generate-client.sh`). `sdk.gen.ts` exposes one static service class per backend tag, `types.gen.ts` mirrors the Pydantic/SQLModel schemas and every operation's request/response, and the `client/` and `core/` submodules hold the axios-based runtime. It is the only way the frontend talks to the API, and is never edited by hand.

- **Regenerate, don't edit**: `scripts/generate-client.sh` dumps `app.main.app.openapi()` (with `FASTAPI_ENV=development`, so the private routes are included) to `frontend/openapi.json` and runs `openapi-ts` with `frontend/openapi-ts.config.ts`.
- **Naming**: backend operation IDs are `<tag>-<function>` (`custom_generate_unique_id` in `backend/app/main.py`); the config groups by tag into `<Tag>Service` classes and strips the tag prefix, giving `ItemsService.readItems`.
- **Runtime**: axios client with `throwOnError: true`, so SDK calls reject on non-2xx; React Query's global `onError` in `main.tsx` logs out on 401/403.
- **Auth**: secured methods declare `security: bearer`; the token comes from the `auth` callback set in `main.tsx` (`localStorage.access_token`).
- Only 422 errors are typed; 400/403/404 `detail` strings are read loosely via `handleError`.

## Relationships

### Contains

- [[files/frontend/src/client/client.gen.ts.md|frontend/src/client/client.gen.ts]]
- [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]]
- [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]
- [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]
- [[modules/frontend/src/client/client|frontend/src/client/client]]
- [[modules/frontend/src/client/core|frontend/src/client/core]]

### Part of

- [[modules/frontend/src|frontend/src]]

### Uses

- Depends on: [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/frontend/src/client/client|frontend/src/client/client]]

### Used by

- Depended on by: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/components/Admin|frontend/src/components/Admin]], [[modules/frontend/src/components/Items|frontend/src/components/Items]], [[modules/frontend/src/components/UserSettings|frontend/src/components/UserSettings]], [[modules/frontend/src/hooks|frontend/src/hooks]], [[modules/frontend/src/routes|frontend/src/routes]], [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]], [[modules/frontend/tests/utils|frontend/tests/utils]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
