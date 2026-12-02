---
id: "file:frontend/tests/login.spec.ts"
type: "file"
path: "frontend/tests/login.spec.ts"
tags:
  - "neuroplex/file"
aliases:
  - "login.spec.ts"
---

# frontend/tests/login.spec.ts

E2E tests of `/login`: visible inputs and links, successful login, invalid email/password messages, logout, protected-route redirect when logged out, and redirect to `/login` when the stored token is invalid.

## Relationships

### Contains

- `fillForm` (function, L7-10)
- `verifyInput` (function, L12-17)

### Part of

- [[modules/frontend/tests|frontend/tests]]

### Uses

- Imports: [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]], [[files/frontend/tests/utils/random.ts.md|frontend/tests/utils/random.ts]], [[packages/@playwright/test|@playwright/test]]
