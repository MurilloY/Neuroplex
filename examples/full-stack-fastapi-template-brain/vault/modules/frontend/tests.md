---
id: "module:frontend/tests"
type: "module"
path: "frontend/tests"
tags:
  - "neuroplex/module"
  - "e2e"
  - "playwright"
  - "tests"
aliases:
  - "tests"
---

# frontend/tests

Playwright end-to-end tests that drive the real SPA against a running backend (Docker Compose or local dev servers). A setup project logs in as the first superuser and saves the storage state that most specs reuse; specs that need a fresh user reset the state, create a user through the dev-only private API or the signup UI, and log in themselves. Password reset is tested end to end by reading the email from Mailpit.

## Relationships

### Contains

- [[files/frontend/tests/admin.spec.ts.md|frontend/tests/admin.spec.ts]]
- [[files/frontend/tests/auth.setup.ts.md|frontend/tests/auth.setup.ts]]
- [[files/frontend/tests/config.ts.md|frontend/tests/config.ts]]
- [[files/frontend/tests/items.spec.ts.md|frontend/tests/items.spec.ts]]
- [[files/frontend/tests/login.spec.ts.md|frontend/tests/login.spec.ts]]
- [[files/frontend/tests/reset-password.spec.ts.md|frontend/tests/reset-password.spec.ts]]
- [[files/frontend/tests/sign-up.spec.ts.md|frontend/tests/sign-up.spec.ts]]
- [[files/frontend/tests/user-settings.spec.ts.md|frontend/tests/user-settings.spec.ts]]
- [[modules/frontend/tests/utils|frontend/tests/utils]]

### Part of

- [[modules/frontend|frontend]]

### Uses

- Depends on: [[modules/frontend/tests/utils|frontend/tests/utils]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
