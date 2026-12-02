---
id: "project"
type: "project"
tags:
  - "neuroplex/project"
  - "fastapi"
  - "full-stack"
  - "postgresql"
  - "react"
  - "template"
aliases:
  - "full-stack-fastapi-template"
---

# full-stack-fastapi-template

Full Stack FastAPI Template is the official starter for building web applications with a FastAPI + PostgreSQL backend and a React/TypeScript single-page frontend; developers generate a project from it and replace the sample "items" domain with their own. The backend (`backend/app`) exposes a JWT-secured REST API under `/api/v1` for login, password recovery by email, self-service accounts, superuser user administration and owner-scoped item CRUD, persisting SQLModel tables migrated with Alembic. The frontend (`frontend/src`) uses TanStack Router and Query and talks to the API exclusively through a TypeScript client generated from the backend's OpenAPI schema. Transactional emails are authored with React Email (`packages/react-email`) and exported to Jinja2 HTML templates the backend fills and sends over SMTP. The repo ships Docker Compose stacks (Traefik, Postgres, Adminer, Mailpit), pytest and Playwright suites, and deployment paths for FastAPI Cloud or a self-hosted server.

Source: https://github.com/fastapi/full-stack-fastapi-template.git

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

## At a glance

| | Count |
|---|---|
| Modules | 37 |
| Files | 135 |
| Symbols | 549 |
| External packages | 54 |
| Concepts | 13 |
| Flows | 10 |
| Relationships | 1880 |
| Notes in this vault | 671 |

## Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]: Users log in with email and password through the OAuth2 password flow and receive an HS256 JWT (`sub` = user id, 8-day expiry). The SPA stores it in localStora…
- [[concepts/automated-testing|Automated testing]]: Backend behavior is covered by pytest against a real database with token fixtures for a superuser and a normal user; user journeys are covered by Playwright e2…
- [[concepts/configuration-and-environments|Configuration and environments]]: All backend settings come from the root `.env` through a pydantic-settings class; `FASTAPI_ENV=development` relaxes the default-secret check, mounts the test-o…
- [[concepts/database-schema-and-migrations|Database schema and migrations]]: SQLModel classes define both the PostgreSQL tables (`user`, `item`) and the API schemas; Alembic migrations evolve the schema (UUID keys, cascade delete, creat…
- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]: TanStack Router file routes split the app into public auth pages and a login-guarded sidebar layout; guards only check for a stored token, while role checks ha…
- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]: The frontend never hand-writes HTTP calls: `scripts/generate-client.sh` dumps the FastAPI OpenAPI schema and @hey-api/openapi-ts generates typed `<Tag>Service`…
- [[concepts/items-and-ownership|Items and ownership]]: Items are the sample domain entity: a title and description owned by a user (`owner_id`, cascade-deleted with the owner). Regular users can only list, read, ed…
- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]: Passwords are hashed with Argon2 via pwdlib, which still verifies legacy bcrypt hashes and reports when a hash should be upgraded; `authenticate` saves the upg…
- [[concepts/password-recovery|Password recovery]]: A user who forgot their password requests a reset email; the backend signs a 48-hour JWT containing the email, sends a link to `/reset-password?token=...`, and…
- [[concepts/release-management|Release management]]: The template's own versioning: `release-notes.md` accumulates "Latest Changes" and the Typer scripts cut dated version sections and extract notes for GitHub re…
- [[concepts/superuser-administration|Superuser administration]]: Users with `is_superuser` can list, create (optionally emailing credentials), edit and delete any user and see all items. The backend enforces it with the `get…
- [[concepts/transactional-emails|Transactional emails]]: Emails (new account, password reset, test) are designed in React with react-email, exported to static HTML containing Jinja2 placeholders, rendered by the back…
- [[concepts/user-accounts-and-self-service|User accounts and self-service]]: Anyone can sign up (`UserRegister` cannot set privilege flags), then manage their own profile, password and account under `/users/me`. Users have a unique emai…

## Flows

- [[flows/admin-creates-a-user|Admin creates a user]]: A superuser fills the Add User dialog (email, password, role and active flags); `POST /users/` is guarded by the superuser dependency, rejects duplicate emails…
- [[flows/admin-opens-the-users-page|Admin opens the users page]]: Visiting `/admin` runs a guard that fetches the current user and redirects non-superusers to `/`; the page then loads `GET /users/` (superuser-only dependency)…
- [[flows/create-an-item|Create an item]]: The Add Item dialog validates title/description and posts them to `POST /items/`; the backend sets `owner_id` to the authenticated user and inserts the row. On…
- [[flows/delete-own-account|Delete own account]]: In Settings > Danger zone the user confirms deletion; `DELETE /users/me` refuses superusers (403) and otherwise deletes the user, whose items are removed by th…
- [[flows/edit-an-item|Edit an item]]: From a row's actions menu the user opens Edit Item, changes title or description and saves; `PUT /items/{id}` checks that the caller owns the item or is a supe…
- [[flows/list-items|List items]]: The `/items` page suspends on the `["items"]` query, which calls `GET /items/?skip=0&limit=100`; the backend returns all items for superusers or only the calle…
- [[flows/log-in|Log in]]: The user submits email and password on `/login`; `useAuth`'s login mutation posts them as an OAuth2 form through the generated client, the backend authenticate…
- [[flows/open-an-authenticated-page|Open an authenticated page]]: Navigating to any page under the `_layout` group first checks that a token exists (else redirect to `/login`), then renders the sidebar, whose `useAuth` query…
- [[flows/recover-and-reset-a-forgotten-password|Recover and reset a forgotten password]]: On `/recover-password` the user submits their email; if it is registered the backend signs a 48-hour reset JWT and emails a link to `/reset-password?token=...`…
- [[flows/sign-up|Sign up]]: A visitor fills the `/signup` form; `useAuth`'s signup mutation calls `POST /users/signup`, which rejects existing emails, converts `UserRegister` to a non-pri…

## Top modules

- [[modules/backend/app|backend/app]]: The FastAPI backend package. `main.py` builds the ASGI app (CORS for FRONTEND_HOST, optional Sentry, all routes mounted under /api/v1, built frontend served at…
- [[modules/frontend/src/client|frontend/src/client]]: Generated TypeScript API client for the FastAPI backend, produced by @hey-api/openapi-ts from the backend's OpenAPI schema (`scripts/generate-client.sh`). `sdk…
- [[modules/backend/app/core|backend/app/core]]: Backend infrastructure shared by every other backend module: typed settings loaded from the root `.env`, the SQLAlchemy engine plus first-superuser seeding, an…
- [[modules/frontend/src|frontend/src]]: Source root of the React + TypeScript single-page app (Vite, TanStack Router, TanStack Query, Tailwind/shadcn UI). `main.tsx` configures the generated API clie…
- [[modules/frontend/src/hooks|frontend/src/hooks]]: Shared React hooks for the frontend. `useAuth` is the central piece: it wraps the generated `LoginService`/`UsersService` calls in React Query for login, signu…
- [[modules/frontend/src/components/Common|frontend/src/components/Common]]: App-wide presentational components shared across pages: the split-screen `AuthLayout` for the public auth pages, the generic paginated `DataTable` used by the…
- [[modules/backend/app/api/routes|backend/app/api/routes]]: The HTTP endpoints of the backend, one APIRouter per OpenAPI tag: `login` (token login, password recovery/reset), `users` (self-service `/users/me`, public sig…
- [[modules/frontend/src/lib|frontend/src/lib]]: Tiny shared helper module from the shadcn/ui setup; it only provides the `cn` class-name combiner used by nearly every UI component.
- [[modules/backend/tests/utils|backend/tests/utils]]: Fixture helpers for the backend pytest suite: random strings/emails, creating users and items directly through `crud`, and obtaining `Authorization: Bearer` he…
- [[modules/frontend/src/components|frontend/src/components]]: All React components of the frontend, grouped by feature: `Admin` (user management dialogs), `Items` (item CRUD dialogs and table columns), `UserSettings` (pro…

## Relationships

### Contains

- [[files/CONTRIBUTING.md.md|CONTRIBUTING.md]]
- [[files/README.md.md|README.md]]
- [[files/deployment-docker-compose.md.md|deployment-docker-compose.md]]
- [[files/deployment.md.md|deployment.md]]
- [[files/development.md.md|development.md]]
- [[files/release-notes.md.md|release-notes.md]]
- [[modules/backend|backend]]
- [[modules/frontend|frontend]]
- [[modules/hooks|hooks]]
- [[modules/packages|packages]]
- [[modules/scripts|scripts]]

## How to use this vault

- Open the **graph view** (Ctrl/Cmd+G) to explore how the code connects. Colors:
  - #d946ef concepts
  - #f97316 flows
  - #3b82f6 modules
  - #22c55e files
  - #94a3b8 symbols
  - #eab308 packages
- Follow links from this page: concepts and flows explain *why*, modules and files show *where*.
- This vault is regenerated by `neuroplex build`; edits made here are overwritten.
  To change the content, edit the notes in the brain's `notes/` folder instead.
