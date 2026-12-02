---
id: "symbol:frontend/src/routes/_layout.tsx#Route"
type: "symbol"
kind: "variable"
path: "frontend/src/routes/_layout.tsx"
lines: "12-21"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Route"
---

# Route

**variable** · lines 12-21 · in [[files/frontend/src/routes/_layout.tsx.md|frontend/src/routes/_layout.tsx]]

Route `/_layout` whose `beforeLoad` throws a redirect to `/login` if `isLoggedIn()` is false, protecting `/`, `/items`, `/admin` and `/settings`.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout.tsx.md|frontend/src/routes/_layout.tsx]]

### Uses

- Calls: [[symbols/frontend/src/hooks/useAuth.ts/isLoggedIn|isLoggedIn]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]

### Flows

- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 1)
