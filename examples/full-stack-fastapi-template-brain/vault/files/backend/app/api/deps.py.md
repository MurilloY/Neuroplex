---
id: "file:backend/app/api/deps.py"
type: "file"
path: "backend/app/api/deps.py"
tags:
  - "neuroplex/file"
  - "auth"
  - "dependencies"
  - "jwt"
aliases:
  - "deps.py"
---

# backend/app/api/deps.py

Shared FastAPI dependencies and their `Annotated` aliases: `get_db`/`SessionDep` (one SQLModel session per request on the global engine), `reusable_oauth2`/`TokenDep` (bearer token with `tokenUrl=/api/v1/login/access-token`), `get_current_user`/`CurrentUser`, and `get_current_active_superuser`.

## Relationships

### Contains

- [[symbols/backend/app/api/deps.py/get_db|get_db]] (function, L21-23)
- [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]] (function, L30-46)
- [[symbols/backend/app/api/deps.py/get_current_active_superuser|get_current_active_superuser]] (function, L52-57)

### Part of

- [[modules/backend/app/api|backend/app/api]]

### Uses

- Imports: [[files/backend/app/core/__init__.py.md|backend/app/core/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/collections|collections]], [[packages/fastapi|fastapi]], [[packages/jwt|jwt]], [[packages/pydantic|pydantic]], [[packages/sqlmodel|sqlmodel]], [[packages/typing|typing]]

### Used by

- Imported by: [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]], [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
