---
id: "module:backend/tests/api/routes"
type: "module"
path: "backend/tests/api/routes"
tags:
  - "neuroplex/module"
aliases:
  - "routes"
---

# backend/tests/api/routes

Pytest API tests that exercise every backend endpoint through FastAPI's `TestClient` against a real PostgreSQL database: items CRUD with ownership checks, login and password recovery/reset (including bcrypt-to-Argon2 rehash on login), the dev-only private user creation, and all users endpoints with their permission and conflict errors.

## Relationships

### Contains

- [[files/backend/tests/api/routes/__init__.py.md|backend/tests/api/routes/__init__.py]]
- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]
- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]
- [[files/backend/tests/api/routes/test_private.py.md|backend/tests/api/routes/test_private.py]]
- [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]]

### Part of

- [[modules/backend/tests/api|backend/tests/api]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/backend/app/core|backend/app/core]], [[modules/backend/tests/utils|backend/tests/utils]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
