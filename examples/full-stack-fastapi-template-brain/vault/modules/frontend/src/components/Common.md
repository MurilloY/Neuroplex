---
id: "module:frontend/src/components/Common"
type: "module"
path: "frontend/src/components/Common"
tags:
  - "neuroplex/module"
  - "layout"
  - "react"
  - "ui"
aliases:
  - "Common"
---

# frontend/src/components/Common

App-wide presentational components shared across pages: the split-screen `AuthLayout` for the public auth pages, the generic paginated `DataTable` used by the items and admin tables, theme switchers, the logo, the footer, and the root route's error and 404 screens. None of them call the API.

## Relationships

### Contains

- [[files/frontend/src/components/Common/Appearance.tsx.md|frontend/src/components/Common/Appearance.tsx]]
- [[files/frontend/src/components/Common/AuthLayout.tsx.md|frontend/src/components/Common/AuthLayout.tsx]]
- [[files/frontend/src/components/Common/DataTable.tsx.md|frontend/src/components/Common/DataTable.tsx]]
- [[files/frontend/src/components/Common/ErrorComponent.tsx.md|frontend/src/components/Common/ErrorComponent.tsx]]
- [[files/frontend/src/components/Common/Footer.tsx.md|frontend/src/components/Common/Footer.tsx]]
- [[files/frontend/src/components/Common/Logo.tsx.md|frontend/src/components/Common/Logo.tsx]]
- [[files/frontend/src/components/Common/NotFound.tsx.md|frontend/src/components/Common/NotFound.tsx]]

### Part of

- [[modules/frontend/src/components|frontend/src/components]]

### Uses

- Depends on: [[modules/frontend/src/components|frontend/src/components]], [[modules/frontend/src/lib|frontend/src/lib]]

### Used by

- Depended on by: [[modules/frontend/src/components/Admin|frontend/src/components/Admin]], [[modules/frontend/src/components/Items|frontend/src/components/Items]], [[modules/frontend/src/components/Sidebar|frontend/src/components/Sidebar]], [[modules/frontend/src/routes|frontend/src/routes]], [[modules/frontend/src/routes/_layout|frontend/src/routes/_layout]]
