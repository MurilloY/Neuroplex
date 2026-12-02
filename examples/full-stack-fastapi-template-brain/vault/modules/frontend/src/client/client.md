---
id: "module:frontend/src/client/client"
type: "module"
path: "frontend/src/client/client"
tags:
  - "neuroplex/module"
  - "api-client"
  - "axios"
  - "generated"
aliases:
  - "client"
---

# frontend/src/client/client

Generated axios HTTP runtime of the API client (@hey-api/client-axios). `createClient` produces the object that every SDK method calls (`client.get/post/...`): it merges config and headers, injects the bearer token for secured operations, serializes bodies and query strings, builds the URL and performs the axios request, throwing on errors when `throwOnError` is set. Regenerated together with the SDK; not edited by hand.

## Relationships

### Contains

- [[files/frontend/src/client/client/client.gen.ts.md|frontend/src/client/client/client.gen.ts]]
- [[files/frontend/src/client/client/index.ts.md|frontend/src/client/client/index.ts]]
- [[files/frontend/src/client/client/types.gen.ts.md|frontend/src/client/client/types.gen.ts]]
- [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

### Part of

- [[modules/frontend/src/client|frontend/src/client]]

### Uses

- Depends on: [[modules/frontend/src/client/core|frontend/src/client/core]]

### Used by

- Depended on by: [[modules/frontend/src/client|frontend/src/client]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
