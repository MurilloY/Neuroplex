---
id: "module:frontend/src"
type: "module"
path: "frontend/src"
tags:
  - "neuroplex/module"
  - "frontend"
  - "react"
  - "spa"
aliases:
  - "src"
---

# frontend/src

Source root of the React + TypeScript single-page app (Vite, TanStack Router, TanStack Query, Tailwind/shadcn UI). `main.tsx` configures the generated API client and query cache and mounts the router built from the file-based `routes/` (compiled into `routeTree.gen.ts`); `client/` talks to the backend, `hooks/` holds auth and UI hooks, `components/` the screens' building blocks and `lib/` small helpers.

- **Boot order** (`main.tsx`): configure `client` (baseURL + auth callback) -> QueryClient with global 401/403 logout -> router from `routeTree.gen.ts` -> providers (theme, query, router, toaster).
- **Routing** is file-based: add a file under `routes/` and the Vite plugin regenerates `routeTree.gen.ts`. Pages under `routes/_layout/` require login (guard in `_layout.tsx`).
- **Data access** always goes through `@/client` services wrapped in React Query (`useSuspenseQuery` for lists, `useMutation` for writes, then `invalidateQueries`).
- **Errors**: business errors become toasts via `handleError`; auth errors force a logout globally.
- `VITE_API_URL` is empty by default, so in production the SPA calls the same origin that serves it (FastAPI serves the built frontend).

## Relationships

### Contains

- [[files/frontend/src/main.tsx.md|frontend/src/main.tsx]]
- [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
- [[files/frontend/src/utils.ts.md|frontend/src/utils.ts]]
- [[modules/frontend/src/client|frontend/src/client]]
- [[modules/frontend/src/components|frontend/src/components]]
- [[modules/frontend/src/hooks|frontend/src/hooks]]
- [[modules/frontend/src/lib|frontend/src/lib]]
- [[modules/frontend/src/routes|frontend/src/routes]]

### Part of

- [[modules/frontend|frontend]]

### Uses

- Depends on: [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/components|frontend/src/components]], [[modules/frontend/src/routes|frontend/src/routes]], [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]

### Used by

- Depended on by: [[modules/frontend/src/components/Admin|frontend/src/components/Admin]], [[modules/frontend/src/components/Items|frontend/src/components/Items]], [[modules/frontend/src/components/Sidebar|frontend/src/components/Sidebar]], [[modules/frontend/src/components/UserSettings|frontend/src/components/UserSettings]], [[modules/frontend/src/hooks|frontend/src/hooks]], [[modules/frontend/src/routes|frontend/src/routes]]
