# Automated testing

Backend behavior is covered by pytest against a real database with token fixtures for a superuser and a normal user; user journeys are covered by Playwright e2e tests that log in via a setup project, seed users through the dev-only private API and read emails from Mailpit.

## Where it lives

- `backend/tests`: Backend pytest suite (run by `scripts/test.sh` in Docker or CI against PostgreSQL). `conftest.py` seeds the first superuser, provides a `TestClient` and token-header fixtures, and wipes all items and users at the end of the session; tests are split into API route tests (`api/routes`), CRUD tests (`crud`) and shared helpers (`utils`).
- `backend/tests/conftest.py`: Pytest fixtures shared by all backend tests: the session-wide DB session, the module-scoped `TestClient`, and superuser / normal-user auth headers.
- `backend/tests/api/routes`: Pytest API tests that exercise every backend endpoint through FastAPI's `TestClient` against a real PostgreSQL database: items CRUD with ownership checks, login and password recovery/reset (including bcrypt-to-Argon2 rehash on login), the dev-only private user creation, and all users endpoints with their permission and conflict errors.
- `backend/tests/utils`: Fixture helpers for the backend pytest suite: random strings/emails, creating users and items directly through `crud`, and obtaining `Authorization: Bearer` headers by logging in through the real `/login/access-token` endpoint with FastAPI's `TestClient`.
- `frontend/tests`: Playwright end-to-end tests that drive the real SPA against a running backend (Docker Compose or local dev servers). A setup project logs in as the first superuser and saves the storage state that most specs reuse; specs that need a fresh user reset the state, create a user through the dev-only private API or the signup UI, and log in themselves. Password reset is tested end to end by reading the email from Mailpit.
- `frontend/tests/auth.setup.ts`: Playwright setup project: logs in through the UI as `FIRST_SUPERUSER` and saves cookies/localStorage (including `access_token`) to `playwright/.auth/user.json` for the other specs.
- `frontend/tests/utils`: Helpers for the Playwright end-to-end tests: UI-driven signup/login/logout, seeding users through the dev-only private API, reading emails from Mailpit, and random test data.
- `create_user` (backend/app/api/routes/private.py): POST `/private/users/` (development only, no auth): creates a `User` with a hashed password directly, skipping duplicate-email checks and emails; used by end-to-end tests.
- `frontend/playwright.config.ts`: Playwright configuration: base URL from `PLAYWRIGHT_BASE_URL` (default `http://localhost:5173`), a `setup` project for login followed by a Chromium project reusing its storage state, CI retries/single worker, and auto-starting `bun run dev` when no external base URL is given.
