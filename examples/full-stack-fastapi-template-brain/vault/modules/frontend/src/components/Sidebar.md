---
id: "module:frontend/src/components/Sidebar"
type: "module"
path: "frontend/src/components/Sidebar"
tags:
  - "neuroplex/module"
aliases:
  - "Sidebar"
---

# frontend/src/components/Sidebar

The collapsible app sidebar of the authenticated layout: logo, navigation links (Dashboard, Items, and Admin only for superusers), the theme switcher and the user menu with settings and logout. It reads the current user from `useAuth` and closes itself on mobile after navigation.

## Relationships

### Contains

- [[files/frontend/src/components/Sidebar/AppSidebar.tsx.md|frontend/src/components/Sidebar/AppSidebar.tsx]]
- [[files/frontend/src/components/Sidebar/Main.tsx.md|frontend/src/components/Sidebar/Main.tsx]]
- [[files/frontend/src/components/Sidebar/User.tsx.md|frontend/src/components/Sidebar/User.tsx]]

### Part of

- [[modules/frontend/src/components|frontend/src/components]]

### Uses

- Depends on: [[modules/frontend/src|frontend/src]], [[modules/frontend/src/components/Common|frontend/src/components/Common]], [[modules/frontend/src/hooks|frontend/src/hooks]]

### Used by

- Depended on by: [[modules/frontend/src/routes|frontend/src/routes]]

### Concepts

- [[concepts/frontend-routing-and-session-guards|Frontend routing and session guards]]
