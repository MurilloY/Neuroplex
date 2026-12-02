---
id: "file:frontend/src/routes/_layout.tsx"
type: "file"
path: "frontend/src/routes/_layout.tsx"
tags:
  - "neuroplex/file"
aliases:
  - "_layout.tsx"
---

# frontend/src/routes/_layout.tsx

Pathless layout route wrapping all authenticated pages: redirects to `/login` when there is no stored token and renders the sidebar, page outlet and footer.

## Relationships

### Contains

- [[symbols/frontend/src/routes/_layout.tsx/Route|Route]] (variable, L12-21)
- [[symbols/frontend/src/routes/_layout.tsx/Layout|Layout]] (component, L23-40)

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Imports: [[files/frontend/src/components/Common/Footer.tsx.md|frontend/src/components/Common/Footer.tsx]], [[files/frontend/src/components/Sidebar/AppSidebar.tsx.md|frontend/src/components/Sidebar/AppSidebar.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[packages/@tanstack/react-router|@tanstack/react-router]]

### Used by

- Imported by: [[files/frontend/src/routeTree.gen.ts.md|frontend/src/routeTree.gen.ts]]
