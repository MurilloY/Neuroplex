---
id: "symbol:frontend/src/routes/_layout/admin.tsx#Route"
type: "symbol"
kind: "variable"
path: "frontend/src/routes/_layout/admin.tsx"
lines: "20-37"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Route"
---

# Route

**variable** · lines 20-37 · in [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

Route `/_layout/admin` whose `beforeLoad` calls `UsersService.readUserMe` and redirects to `/` unless `is_superuser`; sets the page title.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]]

### Concepts

- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]

### Flows

- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 1)
