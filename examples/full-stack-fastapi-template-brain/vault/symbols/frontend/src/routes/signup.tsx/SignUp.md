---
id: "symbol:frontend/src/routes/signup.tsx#SignUp"
type: "symbol"
kind: "component"
path: "frontend/src/routes/signup.tsx"
lines: "60-187"
tags:
  - "neuroplex/symbol"
aliases:
  - "SignUp"
---

# SignUp

**component** · lines 60-187 · in [[files/frontend/src/routes/signup.tsx.md|frontend/src/routes/signup.tsx]]

Registration form; strips `confirm_password` and calls `signUpMutation.mutate`, which hits `POST /users/signup` and navigates to `/login` on success.

## Relationships

### Part of

- [[files/frontend/src/routes/signup.tsx.md|frontend/src/routes/signup.tsx]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/sign-up|Sign up]] (step 1)
