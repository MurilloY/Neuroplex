---
id: "file:frontend/src/utils.ts"
type: "file"
path: "frontend/src/utils.ts"
tags:
  - "neuroplex/file"
aliases:
  - "utils.ts"
---

# frontend/src/utils.ts

Frontend helpers for turning API errors into toast messages (`handleError`) and computing avatar initials (`getInitials`).

## Relationships

### Contains

- [[symbols/frontend/src/utils.ts/extractErrorMessage|extractErrorMessage]] (function, L3-15)
- [[symbols/frontend/src/utils.ts/handleError|handleError]] (function, L17-20)
- [[symbols/frontend/src/utils.ts/getInitials|getInitials]] (function, L22-29)

### Part of

- [[modules/frontend/src|frontend/src]]

### Uses

- Imports: [[packages/axios|axios]]

### Used by

- Imported by: [[files/frontend/src/components/Admin/AddUser.tsx.md|frontend/src/components/Admin/AddUser.tsx]], [[files/frontend/src/components/Admin/DeleteUser.tsx.md|frontend/src/components/Admin/DeleteUser.tsx]], [[files/frontend/src/components/Admin/EditUser.tsx.md|frontend/src/components/Admin/EditUser.tsx]], [[files/frontend/src/components/Items/AddItem.tsx.md|frontend/src/components/Items/AddItem.tsx]], [[files/frontend/src/components/Items/DeleteItem.tsx.md|frontend/src/components/Items/DeleteItem.tsx]], [[files/frontend/src/components/Items/EditItem.tsx.md|frontend/src/components/Items/EditItem.tsx]], [[files/frontend/src/components/Sidebar/User.tsx.md|frontend/src/components/Sidebar/User.tsx]], [[files/frontend/src/components/UserSettings/ChangePassword.tsx.md|frontend/src/components/UserSettings/ChangePassword.tsx]], [[files/frontend/src/components/UserSettings/DeleteConfirmation.tsx.md|frontend/src/components/UserSettings/DeleteConfirmation.tsx]], [[files/frontend/src/components/UserSettings/UserInformation.tsx.md|frontend/src/components/UserSettings/UserInformation.tsx]], [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]], [[files/frontend/src/routes/recover-password.tsx.md|frontend/src/routes/recover-password.tsx]], [[files/frontend/src/routes/reset-password.tsx.md|frontend/src/routes/reset-password.tsx]]
