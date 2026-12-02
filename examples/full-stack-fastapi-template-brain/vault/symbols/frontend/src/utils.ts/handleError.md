---
id: "symbol:frontend/src/utils.ts#handleError"
type: "symbol"
kind: "function"
path: "frontend/src/utils.ts"
lines: "17-20"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "handleError"
---

# handleError

**function** · lines 17-20 · in [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]]

Mutation `onError` helper called with a toast function bound as `this`: extracts a readable message from an AxiosError (first validation `msg` of a 422 `detail` array, or a string `detail` like "Incorrect email or password", else the axios message) and passes it to the toast.

## Relationships

### Part of

- [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]]

### Uses

- Calls: [[symbols/frontend/src/utils.ts/extractErrorMessage|extractErrorMessage]]
