---
id: "file:frontend/vite.config.ts"
type: "file"
path: "frontend/vite.config.ts"
tags:
  - "neuroplex/file"
aliases:
  - "vite.config.ts"
---

# frontend/vite.config.ts

Vite configuration: TanStack Router plugin (generates `routeTree.gen.ts`, auto code-splitting), React SWC and Tailwind plugins, the `@` alias for `src`, and a build output of `../backend/app/frontend` so FastAPI serves the built SPA.

## Relationships

### Part of

- [[modules/frontend|frontend]]

### Uses

- Imports: [[packages/@tailwindcss/vite|@tailwindcss/vite]], [[packages/@tanstack/router-plugin|@tanstack/router-plugin]], [[packages/@vitejs/plugin-react-swc|@vitejs/plugin-react-swc]], [[packages/node_path|node:path]], [[packages/vite|vite]]
