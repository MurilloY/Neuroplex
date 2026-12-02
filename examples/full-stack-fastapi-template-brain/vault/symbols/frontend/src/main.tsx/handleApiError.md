---
id: "symbol:frontend/src/main.tsx#handleApiError"
type: "symbol"
kind: "function"
path: "frontend/src/main.tsx"
lines: "22-30"
tags:
  - "neuroplex/symbol"
aliases:
  - "handleApiError"
---

# handleApiError

**function** · lines 22-30 · in [[files/frontend/src/main.tsx.md|frontend/src/main.tsx]]

Global React Query error handler for queries and mutations: on an AxiosError with status 401 or 403 it removes `access_token` and hard-redirects to `/login`.

## Relationships

### Part of

- [[files/frontend/src/main.tsx.md|frontend/src/main.tsx]]

### Flows

- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 9)
