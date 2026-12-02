---
id: "symbol:backend/app/alembic/env.py#run_migrations_online"
type: "symbol"
kind: "function"
path: "backend/app/alembic/env.py"
lines: "58-80"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "run_migrations_online"
---

# run_migrations_online

**function** · lines 58-80 · in [[files/backend/app/alembic/env.py.md|backend/app/alembic/env.py]]

Creates a `NullPool` engine from the ini section with `sqlalchemy.url` overridden by `settings.DATABASE_URL`, then runs the migrations inside a transaction on a live connection.

## Relationships

### Part of

- [[files/backend/app/alembic/env.py.md|backend/app/alembic/env.py]]

### Uses

- Calls: `get_url`
