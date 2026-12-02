---
id: "module:frontend/src/client/core"
type: "module"
path: "frontend/src/client/core"
tags:
  - "neuroplex/module"
  - "api-client"
  - "generated"
  - "serialization"
aliases:
  - "core"
---

# frontend/src/client/core

Transport-agnostic core of the generated API client (@hey-api/openapi-ts): auth token resolution, body/query/path serializers following OpenAPI serialization styles, URL assembly, argument-to-request mapping, query-key normalization and a fetch-based server-sent-events reader. The axios runtime in `client/client` builds on it; this app only exercises auth, JSON/form serialization and URL building.

## Relationships

### Contains

- [[files/frontend/src/client/core/auth.gen.ts.md|frontend/src/client/core/auth.gen.ts]]
- [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]]
- [[files/frontend/src/client/core/params.gen.ts.md|frontend/src/client/core/params.gen.ts]]
- [[files/frontend/src/client/core/pathSerializer.gen.ts.md|frontend/src/client/core/pathSerializer.gen.ts]]
- [[files/frontend/src/client/core/queryKeySerializer.gen.ts.md|frontend/src/client/core/queryKeySerializer.gen.ts]]
- [[files/frontend/src/client/core/serverSentEvents.gen.ts.md|frontend/src/client/core/serverSentEvents.gen.ts]]
- [[files/frontend/src/client/core/types.gen.ts.md|frontend/src/client/core/types.gen.ts]]
- [[files/frontend/src/client/core/utils.gen.ts.md|frontend/src/client/core/utils.gen.ts]]

### Part of

- [[modules/frontend/src/client|frontend/src/client]]

### Used by

- Depended on by: [[modules/frontend/src/client/client|frontend/src/client/client]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
