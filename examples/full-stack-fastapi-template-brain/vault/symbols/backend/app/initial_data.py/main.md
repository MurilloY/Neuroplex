---
id: "symbol:backend/app/initial_data.py#main"
type: "symbol"
kind: "function"
path: "backend/app/initial_data.py"
lines: "16-19"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "main"
---

# main

**function** · lines 16-19 · in [[files/backend/app/initial_data.py.md|backend/app/initial_data.py]]

CLI entry of the seed script: logs and calls `init()`, which runs `init_db` in a fresh session to ensure the first superuser exists.

## Relationships

### Part of

- [[files/backend/app/initial_data.py.md|backend/app/initial_data.py]]

### Uses

- Calls: `init`
