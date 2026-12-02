---
id: "symbol:backend/tests/utils/utils.py#get_superuser_token_headers"
type: "symbol"
kind: "function"
path: "backend/tests/utils/utils.py"
lines: "17-26"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_superuser_token_headers"
---

# get_superuser_token_headers

**function** · lines 17-26 · in [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]]

Logs in as `FIRST_SUPERUSER` with `FIRST_SUPERUSER_PASSWORD` from settings and returns bearer headers for superuser-only endpoint tests.

## Relationships

### Part of

- [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]

### Used by

- Called by: `superuser_token_headers`
