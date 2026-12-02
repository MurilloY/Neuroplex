---
id: "file:frontend/tests/config.ts"
type: "file"
path: "frontend/tests/config.ts"
tags:
  - "neuroplex/file"
aliases:
  - "config.ts"
---

# frontend/tests/config.ts

Loads the repository-root `.env` with dotenv and exports the first superuser's email and password for the tests.

## Relationships

### Contains

- [[symbols/frontend/tests/config.ts/getEnvVar|getEnvVar]] (function, L10-16)
- `firstSuperuser` (variable, L18-18)
- `firstSuperuserPassword` (variable, L19-19)

### Part of

- [[modules/frontend/tests|frontend/tests]]

### Uses

- Imports: [[packages/dotenv|dotenv]], [[packages/node_path|node:path]], [[packages/node_url|node:url]]

### Used by

- Imported by: [[files/frontend/tests/admin.spec.ts.md|frontend/tests/admin.spec.ts]], [[files/frontend/tests/auth.setup.ts.md|frontend/tests/auth.setup.ts]], [[files/frontend/tests/login.spec.ts.md|frontend/tests/login.spec.ts]], [[files/frontend/tests/user-settings.spec.ts.md|frontend/tests/user-settings.spec.ts]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
