---
id: "file:backend/app/initial_data.py"
type: "file"
path: "backend/app/initial_data.py"
tags:
  - "neuroplex/file"
aliases:
  - "initial_data.py"
---

# backend/app/initial_data.py

Script run by `scripts/prestart.sh` after migrations to seed the database: opens a session on the shared engine and calls `init_db`, which creates the first superuser if missing.

## Relationships

### Contains

- `init` (function, L11-13)
- [[symbols/backend/app/initial_data.py/main|main]] (function, L16-19)

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Imports: [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[packages/logging|logging]], [[packages/sqlmodel|sqlmodel]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
