---
id: "module:backend/tests"
type: "module"
path: "backend/tests"
tags:
  - "neuroplex/module"
aliases:
  - "tests"
---

# backend/tests

Backend pytest suite (run by `scripts/test.sh` in Docker or CI against PostgreSQL). `conftest.py` seeds the first superuser, provides a `TestClient` and token-header fixtures, and wipes all items and users at the end of the session; tests are split into API route tests (`api/routes`), CRUD tests (`crud`) and shared helpers (`utils`).

## Relationships

### Contains

- [[files/backend/tests/__init__.py.md|backend/tests/__init__.py]]
- [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]
- [[modules/backend/tests/api|backend/tests/api]]
- [[modules/backend/tests/crud|backend/tests/crud]]
- [[modules/backend/tests/scripts|backend/tests/scripts]]
- [[modules/backend/tests/utils|backend/tests/utils]]

### Part of

- [[modules/backend|backend]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/core|backend/app/core]], [[modules/backend/tests/utils|backend/tests/utils]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
