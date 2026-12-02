---
id: "module:backend/app/api"
type: "module"
path: "backend/app/api"
tags:
  - "neuroplex/module"
  - "api"
  - "auth"
  - "dependencies"
aliases:
  - "api"
---

# backend/app/api

The HTTP layer of the backend. `main.py` assembles `api_router` from the route modules (adding the `private` router only in development), and `deps.py` provides the FastAPI dependencies every route relies on: a per-request DB session, the authenticated user decoded from the bearer JWT, and the superuser guard. The endpoints themselves live in the `routes` submodule.

- Auth chain: `OAuth2PasswordBearer` extracts the token -> `get_current_user` validates it and loads the user -> optional `get_current_active_superuser`.
- An invalid token yields **403**, not 401; the frontend treats both 401 and 403 as "log out" (`frontend/src/main.tsx`). This means a regular user hitting an admin endpoint is also logged out by the SPA, which is why the admin UI is hidden for non-superusers.
- Token decoding lives here, while token signing is in `core/security.py`.
- `private` routes are excluded from production simply by not being included in the router.

## Relationships

### Contains

- [[files/backend/app/api/__init__.py.md|backend/app/api/__init__.py]]
- [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]]
- [[files/backend/app/api/main.py.md|backend/app/api/main.py]]
- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Part of

- [[modules/backend/app|backend/app]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/backend/app/core|backend/app/core]]

### Used by

- Depended on by: [[modules/backend/app|backend/app]], [[modules/backend/app/api/routes|backend/app/api/routes]]
