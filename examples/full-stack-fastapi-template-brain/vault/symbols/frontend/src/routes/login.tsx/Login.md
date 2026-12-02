---
id: "symbol:frontend/src/routes/login.tsx#Login"
type: "symbol"
kind: "component"
path: "frontend/src/routes/login.tsx"
lines: "53-142"
tags:
  - "neuroplex/symbol"
aliases:
  - "Login"
---

# Login

**component** · lines 53-142 · in [[files/frontend/src/routes/login.tsx.md|frontend/src/routes/login.tsx]]

Login form (fields `username`/`password` matching the OAuth2 form body); on submit calls `loginMutation.mutate`, which stores the token and navigates to `/`, or shows an error toast such as "Incorrect email or password".

## Relationships

### Part of

- [[files/frontend/src/routes/login.tsx.md|frontend/src/routes/login.tsx]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]

### Flows

- [[flows/log-in|Log in]] (step 1)
