---
id: "symbol:frontend/src/components/Sidebar/AppSidebar.tsx#AppSidebar"
type: "symbol"
kind: "component"
path: "frontend/src/components/Sidebar/AppSidebar.tsx"
lines: "20-41"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "AppSidebar"
---

# AppSidebar

**component** · lines 20-41 · in [[files/frontend/src/components/Sidebar/AppSidebar.tsx.md|frontend/src/components/Sidebar/AppSidebar.tsx]]

Icon-collapsible sidebar; shows Dashboard (`/`) and Items (`/items`) for everyone and adds Admin (`/admin`) when `currentUser.is_superuser`. Hiding the link is only cosmetic; the admin route and API enforce the rule.

## Relationships

### Part of

- [[files/frontend/src/components/Sidebar/AppSidebar.tsx.md|frontend/src/components/Sidebar/AppSidebar.tsx]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]

### Flows

- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 4)
