---
id: "module:frontend/src/routes/_layout"
type: "module"
path: "frontend/src/routes/_layout"
tags:
  - "neuroplex/module"
  - "admin"
  - "items"
  - "pages"
  - "settings"
aliases:
  - "_layout"
---

# frontend/src/routes/_layout

The authenticated pages rendered inside the sidebar layout: the dashboard greeting (`/`), the items list (`/items`), the superuser-only users admin (`/admin`) and the user settings tabs (`/settings`). List pages fetch with `useSuspenseQuery` under the `items`/`users` query keys (which the mutation dialogs invalidate) and render them in the shared `DataTable`.

## Relationships

### Contains

- [[files/frontend/src/routes/_layout/admin.tsx.md|frontend/src/routes/_layout/admin.tsx]]
- [[files/frontend/src/routes/_layout/index.tsx.md|frontend/src/routes/_layout/index.tsx]]
- [[files/frontend/src/routes/_layout/items.tsx.md|frontend/src/routes/_layout/items.tsx]]
- [[files/frontend/src/routes/_layout/settings.tsx.md|frontend/src/routes/_layout/settings.tsx]]

### Part of

- [[modules/frontend/src/routes|frontend/src/routes]]

### Uses

- Depends on: [[modules/frontend/src/client|frontend/src/client]], [[modules/frontend/src/components/Admin|frontend/src/components/Admin]], [[modules/frontend/src/components/Common|frontend/src/components/Common]], [[modules/frontend/src/components/Items|frontend/src/components/Items]], [[modules/frontend/src/components/Pending|frontend/src/components/Pending]], [[modules/frontend/src/components/UserSettings|frontend/src/components/UserSettings]], [[modules/frontend/src/hooks|frontend/src/hooks]]

### Used by

- Depended on by: [[modules/frontend/src|frontend/src]]

### Concepts

- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]
