---
id: "file:backend/app/models.py"
type: "file"
path: "backend/app/models.py"
tags:
  - "neuroplex/file"
  - "models"
  - "persistence"
  - "schemas"
aliases:
  - "models.py"
---

# backend/app/models.py

All SQLModel classes in one place: the `User` and `Item` tables (UUID keys, `created_at`, one-to-many with cascade delete) plus the request/response schemas derived from shared bases (create/update/public/list variants), and small payloads like `Message`, `Token`, `TokenPayload` and `NewPassword`. Field constraints here (email max 255, password 8-128 chars, title 1-255) are what the API validates.

## Relationships

### Contains

- `get_datetime_utc` (function, L8-9)
- [[symbols/backend/app/models.py/UserBase|UserBase]] (class, L13-17)
- [[symbols/backend/app/models.py/UserCreate|UserCreate]] (class, L21-22)
- [[symbols/backend/app/models.py/UserRegister|UserRegister]] (class, L25-28)
- [[symbols/backend/app/models.py/UserUpdate|UserUpdate]] (class, L32-37)
- [[symbols/backend/app/models.py/UserUpdateMe|UserUpdateMe]] (class, L40-42)
- [[symbols/backend/app/models.py/UpdatePassword|UpdatePassword]] (class, L45-47)
- [[symbols/backend/app/models.py/User|User]] (class, L51-55)
- [[symbols/backend/app/models.py/UserPublic|UserPublic]] (class, L59-61)
- [[symbols/backend/app/models.py/UsersPublic|UsersPublic]] (class, L64-66)
- [[symbols/backend/app/models.py/ItemBase|ItemBase]] (class, L70-72)
- [[symbols/backend/app/models.py/ItemCreate|ItemCreate]] (class, L76-77)
- [[symbols/backend/app/models.py/ItemUpdate|ItemUpdate]] (class, L81-83)
- [[symbols/backend/app/models.py/Item|Item]] (class, L87-93)
- [[symbols/backend/app/models.py/ItemPublic|ItemPublic]] (class, L97-100)
- [[symbols/backend/app/models.py/ItemsPublic|ItemsPublic]] (class, L103-105)
- [[symbols/backend/app/models.py/Message|Message]] (class, L109-110)
- [[symbols/backend/app/models.py/Token|Token]] (class, L114-116)
- [[symbols/backend/app/models.py/TokenPayload|TokenPayload]] (class, L120-121)
- [[symbols/backend/app/models.py/NewPassword|NewPassword]] (class, L124-126)

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Imports: [[packages/datetime|datetime]], [[packages/pydantic|pydantic]], [[packages/sqlmodel|sqlmodel]], [[packages/uuid|uuid]]

### Used by

- Imported by: [[files/backend/app/alembic/env.py.md|backend/app/alembic/env.py]], [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]], [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]], [[files/backend/app/core/db.py.md|backend/app/core/db.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_private.py.md|backend/tests/api/routes/test_private.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]], [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]], [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
