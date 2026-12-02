---
id: "module:backend/app/api/routes"
type: "module"
path: "backend/app/api/routes"
tags:
  - "neuroplex/module"
  - "api"
  - "auth"
  - "items"
  - "routes"
  - "users"
aliases:
  - "routes"
---

# backend/app/api/routes

The HTTP endpoints of the backend, one APIRouter per OpenAPI tag: `login` (token login, password recovery/reset), `users` (self-service `/users/me`, public signup, superuser administration), `items` (owner-scoped CRUD), `utils` (test email, health check) and `private` (dev-only user creation for tests). Routes depend on `api/deps.py` for the DB session, current user and superuser guard, and use `crud.py`, `models.py` and `utils.py` for persistence and email.

| Router | Prefix | Auth |
|---|---|---|
| `login.py` | (none) | public, except `test-token` (user) and `password-recovery-html-content` (superuser) |
| `users.py` | `/users` | `/signup` public; `/me*` current user; list/create/update/delete by id superuser |
| `items.py` | `/items` | current user; owner-or-superuser check per item |
| `utils.py` | `/utils` | `test-email` superuser; `health-check` public |
| `private.py` | `/private` | none, mounted only in development |

- Authorization is expressed with `dependencies=[Depends(get_current_active_superuser)]` or a `CurrentUser` parameter plus inline ownership checks.
- Anti-enumeration: password recovery always answers the same; reset uses one "Invalid token" error for bad tokens and unknown users.
- Route function names become SDK method names in the frontend (`<tag>-<name>` operation IDs), so renaming one is a client-breaking change until `scripts/generate-client.sh` is rerun.

## Relationships

### Contains

- [[files/backend/app/api/routes/__init__.py.md|backend/app/api/routes/__init__.py]]
- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]
- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]
- [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]]
- [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]]
- [[files/backend/app/api/routes/utils.py.md|backend/app/api/routes/utils.py]]

### Part of

- [[modules/backend/app/api|backend/app/api]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/api|backend/app/api]], [[modules/backend/app/core|backend/app/core]]

### Used by

- Depended on by: [[modules/backend/app/api|backend/app/api]], [[modules/backend/tests/api/routes|backend/tests/api/routes]], [[modules/backend/tests/utils|backend/tests/utils]], [[modules/frontend/src/client|frontend/src/client]]
