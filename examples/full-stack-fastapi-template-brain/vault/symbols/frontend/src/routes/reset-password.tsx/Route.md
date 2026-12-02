---
id: "symbol:frontend/src/routes/reset-password.tsx#Route"
type: "symbol"
kind: "variable"
path: "frontend/src/routes/reset-password.tsx"
lines: "49-67"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Route"
---

# Route

**variable** · lines 49-67 · in [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]

Route `/reset-password` with a zod-validated `token` search param; redirects logged-in users to `/` and requests without a token to `/login`.

## Relationships

### Part of

- [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]

### Uses

- Calls: [[symbols/frontend/src/hooks/useAuth.ts/isLoggedIn|isLoggedIn]]
