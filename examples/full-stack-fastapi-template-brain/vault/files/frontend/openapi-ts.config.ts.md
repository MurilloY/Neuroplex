---
id: "file:frontend/openapi-ts.config.ts"
type: "file"
path: "frontend/openapi-ts.config.ts"
tags:
  - "neuroplex/file"
aliases:
  - "openapi-ts.config.ts"
---

# frontend/openapi-ts.config.ts

Configuration for @hey-api/openapi-ts: reads `openapi.json` and generates `src/client` with the axios client (`throwOnError: true`), preserved-case types, and static `<Tag>Service` classes whose method names strip the `<tag>-` prefix of the operation IDs.

## Relationships

### Part of

- [[modules/frontend|frontend]]

### Uses

- Imports: [[packages/@hey-api/openapi-ts|@hey-api/openapi-ts]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
