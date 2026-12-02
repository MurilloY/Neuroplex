---
id: "file:frontend/tests/admin.spec.ts"
type: "file"
path: "frontend/tests/admin.spec.ts"
tags:
  - "neuroplex/file"
aliases:
  - "admin.spec.ts"
---

# frontend/tests/admin.spec.ts

E2E tests of the `/admin` page: title and Add User button, creating regular and superusers, editing and deleting users, form validation (email, 8-char password, matching passwords), and access control (a regular user is redirected away, a superuser gets in).

## Relationships

### Part of

- [[modules/frontend/tests|frontend/tests]]

### Uses

- Imports: [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]], [[files/frontend/tests/utils/privateApi.ts.md|frontend/tests/utils/privateApi.ts]], [[files/frontend/tests/utils/random.ts.md|frontend/tests/utils/random.ts]], [[files/frontend/tests/utils/user.ts.md|frontend/tests/utils/user.ts]], [[packages/@playwright/test|@playwright/test]]
