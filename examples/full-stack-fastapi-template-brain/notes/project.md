## Architecture

```
Browser (React SPA, frontend/src)
  routes/* pages -> hooks/useAuth, components/* dialogs
  -> React Query -> client/sdk.gen.ts (LoginService, UsersService, ItemsService...)
  -> axios client (bearer token from localStorage)
      |  HTTP /api/v1/*
FastAPI (backend/app/main.py)
  api/main.py api_router -> api/routes/{login,users,items,utils,private}.py
  -> api/deps.py (SessionDep, CurrentUser, superuser guard)
  -> crud.py / inline SQLModel queries -> models.py (User, Item)
  -> PostgreSQL (schema by alembic/versions)
  utils.py -> email-templates/*.html (from packages/react-email) -> SMTP (Mailpit locally)
```

- **Auth**: OAuth2 password flow; `POST /login/access-token` returns an HS256 JWT (`sub` = user id, 8-day expiry) stored in `localStorage.access_token`. Any 401/403 in the SPA clears it and redirects to `/login`.
- **Roles**: `is_superuser` unlocks `/users` administration and all items; regular users only see their own items. The first superuser is seeded from `FIRST_SUPERUSER` by `prestart.sh`.
- **Contract**: route function names + tags become SDK methods (`<tag>-<name>` operation IDs); regenerate with `scripts/generate-client.sh` after backend changes.
- **Serving**: in development Vite (:5173) and FastAPI (:8000) run separately; in production `vite build` writes into `backend/app/frontend` and FastAPI serves the SPA on the same origin.
- **Config**: one root `.env` read by `app/core/config.py`; `changethis` secrets are rejected outside `FASTAPI_ENV=development`, which also mounts the test-only `/private` routes.
- **Quality**: backend pytest against a real DB (`backend/tests`), Playwright e2e (`frontend/tests`) using Mailpit for email flows.
