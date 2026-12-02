---
id: "symbol:frontend/src/client/client/utils.gen.ts#buildUrl"
type: "symbol"
kind: "function"
path: "frontend/src/client/client/utils.gen.ts"
lines: "127-144"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "buildUrl"
---

# buildUrl

**function** · lines 127-144 · in [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

Builds the final request URL from the request or instance `baseURL`, URL template, path params and serialized query (unless axios's own `paramsSerializer` will handle the query).

## Relationships

### Part of

- [[files/frontend/src/client/client/utils.gen.ts.md|frontend/src/client/client/utils.gen.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/core/utils.gen.ts/getUrl|getUrl]], [[symbols/frontend/src/client/client/utils.gen.ts/createQuerySerializer|createQuerySerializer]]

### Used by

- Called by: [[symbols/frontend/src/client/client/client.gen.ts/createClient|createClient]]
