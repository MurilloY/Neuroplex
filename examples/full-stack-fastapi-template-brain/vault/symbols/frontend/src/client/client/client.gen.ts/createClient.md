---
id: "symbol:frontend/src/client/client/client.gen.ts#createClient"
type: "symbol"
kind: "function"
path: "frontend/src/client/client/client.gen.ts"
lines: "12-161"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "createClient"
---

# createClient

**function** · lines 12-161 · in [[files/frontend/src/client/client/client.gen.ts.md|frontend/src/client/client/client.gen.ts]]

Creates the client: an axios instance (or a provided one) plus `request`, which merges config and headers, calls `setAuthParams` when the operation has `security`, runs the optional request validator and body serializer, builds the full URL, sends it with axios and applies response validators/transformers. With `throwOnError` (as configured in this app) axios errors are rethrown; otherwise they are returned with an `error` field. `setConfig` later updates the shared defaults (used by `main.tsx` for baseURL and auth).

## Relationships

### Part of

- [[files/frontend/src/client/client/client.gen.ts.md|frontend/src/client/client/client.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/client/utils.gen.ts/createConfig|createConfig]], [[symbols/frontend/src/client/client/utils.gen.ts/mergeConfigs|mergeConfigs]], [[symbols/frontend/src/client/client/utils.gen.ts/mergeHeaders|mergeHeaders]], [[symbols/frontend/src/client/client/utils.gen.ts/setAuthParams|setAuthParams]], [[symbols/frontend/src/client/client/utils.gen.ts/buildUrl|buildUrl]], [[symbols/frontend/src/client/core/utils.gen.ts/getValidRequestBody|getValidRequestBody]], [[symbols/frontend/src/client/core/serverSentEvents.gen.ts/createSseClient|createSseClient]]

### Used by

- Called by: [[symbols/frontend/src/client/client.gen.ts/client|client]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
