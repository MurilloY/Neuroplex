---
id: "file:backend/tests/conftest.py"
type: "file"
path: "backend/tests/conftest.py"
tags:
  - "neuroplex/file"
aliases:
  - "conftest.py"
---

# backend/tests/conftest.py

Pytest fixtures shared by all backend tests: the session-wide DB session, the module-scoped `TestClient`, and superuser / normal-user auth headers.

## Relationships

### Contains

- [[symbols/backend/tests/conftest.py/db|db]] (function, L15-24)
- [[symbols/backend/tests/conftest.py/client|client]] (function, L27-30)
- `superuser_token_headers` (function, L33-35)
- [[symbols/backend/tests/conftest.py/normal_user_token_headers|normal_user_token_headers]] (function, L38-42)

### Part of

- [[modules/backend/tests|backend/tests]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[files/backend/app/main.py.md|backend/app/main.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]], [[packages/collections|collections]], [[packages/fastapi|fastapi]], [[packages/pytest|pytest]], [[packages/sqlmodel|sqlmodel]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
