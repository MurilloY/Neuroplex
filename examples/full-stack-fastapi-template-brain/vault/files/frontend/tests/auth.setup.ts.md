---
id: "file:frontend/tests/auth.setup.ts"
type: "file"
path: "frontend/tests/auth.setup.ts"
tags:
  - "neuroplex/file"
aliases:
  - "auth.setup.ts"
---

# frontend/tests/auth.setup.ts

Playwright setup project: logs in through the UI as `FIRST_SUPERUSER` and saves cookies/localStorage (including `access_token`) to `playwright/.auth/user.json` for the other specs.

## Relationships

### Part of

- [[modules/frontend/tests|frontend/tests]]

### Uses

- Imports: [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]], [[packages/@playwright/test|@playwright/test]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
