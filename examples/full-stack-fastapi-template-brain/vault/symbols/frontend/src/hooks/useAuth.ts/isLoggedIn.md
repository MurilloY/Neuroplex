---
id: "symbol:frontend/src/hooks/useAuth.ts#isLoggedIn"
type: "symbol"
kind: "function"
path: "frontend/src/hooks/useAuth.ts"
lines: "14-16"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "isLoggedIn"
---

# isLoggedIn

**function** · lines 14-16 · in [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]]

Returns true when an `access_token` is stored in localStorage; used synchronously by route guards and to enable the current-user query. It does not validate the token.

## Relationships

### Part of

- [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]]

### Used by

- Called by: [[symbols/frontend/src/routes/_layout.tsx/Route|Route]], [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]], [[symbols/frontend/src/routes/recover-password.tsx/Route|Route]], [[symbols/frontend/src/routes/login.tsx/Route|Route]], [[symbols/frontend/src/routes/signup.tsx/Route|Route]], [[symbols/frontend/src/routes/reset-password.tsx/Route|Route]]

### Flows

- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 2)
