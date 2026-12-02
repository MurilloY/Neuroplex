---
id: "file:frontend/tests/reset-password.spec.ts"
type: "file"
path: "frontend/tests/reset-password.spec.ts"
tags:
  - "neuroplex/file"
aliases:
  - "reset-password.spec.ts"
---

# frontend/tests/reset-password.spec.ts

E2E tests of password recovery: the recover page UI, the full flow of requesting a reset, opening the link from the Mailpit email and logging in with the new password, an invalid reset link, and weak-password validation.

## Relationships

### Part of

- [[modules/frontend/tests|frontend/tests]]

### Uses

- Imports: [[files/frontend/tests/utils/mailpit.ts.md|frontend/tests/utils/mailpit.ts]], [[files/frontend/tests/utils/random.ts.md|frontend/tests/utils/random.ts]], [[files/frontend/tests/utils/user.ts.md|frontend/tests/utils/user.ts]], [[packages/@playwright/test|@playwright/test]]

### Concepts

- [[concepts/password-recovery|Password recovery]]
