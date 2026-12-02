---
id: "module:frontend"
type: "module"
path: "frontend"
tags:
  - "neuroplex/module"
  - "frontend"
  - "react"
  - "vite"
aliases:
  - "frontend"
---

# frontend

The React + TypeScript single-page app (Vite, TanStack Router and Query, Tailwind and shadcn/ui), managed with Bun as a workspace of the root `package.json`. `src/` holds the application and the generated API client, `tests/` the Playwright e2e suite; config files wire up the build (output into the backend for same-origin serving), client generation and e2e runs.

- Dev: `bun run dev` serves on :5173 and calls the API at `VITE_API_URL`; prod: `bun run build` emits into `backend/app/frontend` and FastAPI serves it on the same origin.
- Regenerate `src/client` with `scripts/generate-client.sh` after any backend schema change.
- E2E tests need a backend running with `FASTAPI_ENV=development` (private user API) and Mailpit for email-based flows.

## Relationships

### Contains

- [[files/frontend/README.md.md|frontend/README.md]]
- [[files/frontend/openapi-ts.config.ts.md|frontend/openapi-ts.config.ts]]
- [[files/frontend/playwright.config.ts.md|frontend/playwright.config.ts]]
- [[files/frontend/vite.config.ts.md|frontend/vite.config.ts]]
- [[modules/frontend/src|frontend/src]]
- [[modules/frontend/tests|frontend/tests]]

### Part of

- [[Home|full-stack-fastapi-template]]
