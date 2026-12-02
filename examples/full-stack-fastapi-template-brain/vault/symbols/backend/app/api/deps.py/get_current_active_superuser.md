---
id: "symbol:backend/app/api/deps.py#get_current_active_superuser"
type: "symbol"
kind: "function"
path: "backend/app/api/deps.py"
lines: "52-57"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_current_active_superuser"
---

# get_current_active_superuser

**function** · lines 52-57 · in [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]]

Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to admin-only routes.

## Relationships

### Part of

- [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 3)
- [[flows/admin-opens-the-users-page|Admin opens the users page]] (step 8)
