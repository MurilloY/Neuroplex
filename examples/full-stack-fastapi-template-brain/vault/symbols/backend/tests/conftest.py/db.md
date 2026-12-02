---
id: "symbol:backend/tests/conftest.py#db"
type: "symbol"
kind: "function"
path: "backend/tests/conftest.py"
lines: "15-24"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "db"
---

# db

**function** · lines 15-24 · in [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

Session-scoped autouse fixture: opens a session, runs `init_db` to ensure the first superuser exists, yields it, then deletes every `Item` and `User` row on teardown. Tests therefore share one real database.

## Relationships

### Part of

- [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

### Uses

- Calls: [[symbols/backend/app/core/db.py/init_db|init_db]]
