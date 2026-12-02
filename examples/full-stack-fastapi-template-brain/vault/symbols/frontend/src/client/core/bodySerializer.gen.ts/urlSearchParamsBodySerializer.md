---
id: "symbol:frontend/src/client/core/bodySerializer.gen.ts#urlSearchParamsBodySerializer"
type: "symbol"
kind: "variable"
path: "frontend/src/client/core/bodySerializer.gen.ts"
lines: "65-82"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "urlSearchParamsBodySerializer"
---

# urlSearchParamsBodySerializer

**variable** · lines 65-82 · in [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]]

Serializes an object to an `application/x-www-form-urlencoded` string; used by `LoginService.loginAccessToken` because the OAuth2 login endpoint expects form data.

## Relationships

### Part of

- [[files/frontend/src/client/core/bodySerializer.gen.ts.md|frontend/src/client/core/bodySerializer.gen.ts]]

### Uses

- Calls: `serializeUrlSearchParamsPair`
