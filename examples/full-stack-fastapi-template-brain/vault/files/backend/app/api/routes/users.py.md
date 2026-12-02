---
id: "file:backend/app/api/routes/users.py"
type: "file"
path: "backend/app/api/routes/users.py"
tags:
  - "neuroplex/file"
  - "admin"
  - "users"
aliases:
  - "users.py"
---

# backend/app/api/routes/users.py

Users router under `/users` (tag `users`): the current user's profile, password and account deletion (`/me`), public `/signup`, and superuser-only listing, creation (with welcome email), update and deletion of any user.

## Relationships

### Contains

- [[symbols/backend/app/api/routes/users.py/read_users|read_users]] (route, L32-51)
- [[symbols/backend/app/api/routes/users.py/create_user|create_user]] (route, L54-78)
- [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]] (route, L81-100)
- [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]] (route, L103-121)
- [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]] (route, L124-129)
- [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]] (route, L132-143)
- [[symbols/backend/app/api/routes/users.py/register_user|register_user]] (route, L146-159)
- [[symbols/backend/app/api/routes/users.py/read_user_by_id|read_user_by_id]] (route, L162-179)
- [[symbols/backend/app/api/routes/users.py/update_user|update_user]] (route, L182-211)
- [[symbols/backend/app/api/routes/users.py/delete_user|delete_user]] (route, L214-232)

### Part of

- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[packages/fastapi|fastapi]], [[packages/sqlmodel|sqlmodel]], [[packages/typing|typing]], [[packages/uuid|uuid]]

### Used by

- Imported by: [[files/backend/app/api/main.py.md|backend/app/api/main.py]]
