---
id: "file:backend/app/api/routes/private.py"
type: "file"
path: "backend/app/api/routes/private.py"
tags:
  - "neuroplex/file"
aliases:
  - "private.py"
---

# backend/app/api/routes/private.py

Router under `/private` (tag `private`) that creates users without authentication. Only mounted when `FASTAPI_ENV == "development"`; the Playwright tests use it to seed accounts.

## Relationships

### Contains

- [[symbols/backend/app/api/routes/private.py/PrivateUserCreate|PrivateUserCreate]] (class, L16-20)
- [[symbols/backend/app/api/routes/private.py/create_user|create_user]] (route, L23-38)

### Part of

- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Uses

- Imports: [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/fastapi|fastapi]], [[packages/pydantic|pydantic]], [[packages/typing|typing]]

### Used by

- Imported by: [[files/backend/app/api/main.py.md|backend/app/api/main.py]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
