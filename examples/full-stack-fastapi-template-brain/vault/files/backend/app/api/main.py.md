---
id: "file:backend/app/api/main.py"
type: "file"
path: "backend/app/api/main.py"
tags:
  - "neuroplex/file"
aliases:
  - "main.py"
---

# backend/app/api/main.py

Builds `api_router` by including the `login`, `users`, `utils` and `items` routers, plus `private` only when `settings.FASTAPI_ENV == "development"`. `app/main.py` mounts it under `/api/v1`.

## Relationships

### Part of

- [[modules/backend/app/api|backend/app/api]]

### Uses

- Imports: [[files/backend/app/api/routes/__init__.py.md|backend/app/api/routes/__init__.py]], [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]], [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[packages/fastapi|fastapi]]

### Used by

- Imported by: [[files/backend/app/main.py.md|backend/app/main.py]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
