---
id: "symbol:frontend/src/routes/_layout/settings.tsx#UserSettings"
type: "symbol"
kind: "component"
path: "frontend/src/routes/_layout/settings.tsx"
lines: "26-61"
tags:
  - "neuroplex/symbol"
aliases:
  - "UserSettings"
---

# UserSettings

**component** · lines 26-61 · in [[files/frontend/src/routes/_layout/settings.tsx.md|frontend/src/routes/_layout/settings.tsx]]

Renders the My profile (`UserInformation`), Password (`ChangePassword`) and Danger zone (`DeleteAccount`) tabs once the current user is loaded. It slices the tabs for superusers, but `slice(0, 3)` keeps all three, so superusers still see Danger zone even though the backend refuses to let them delete themselves.

## Relationships

### Part of

- [[files/frontend/src/routes/_layout/settings.tsx.md|frontend/src/routes/_layout/settings.tsx]]

### Concepts

- [[concepts/user-accounts-and-self-service|User accounts and self-service]]

### Flows

- [[flows/delete-own-account|Delete own account]] (step 1)
