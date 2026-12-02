---
id: "flow:delete-own-account"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Delete own account"
---

# Delete own account

In Settings > Danger zone the user confirms deletion; `DELETE /users/me` refuses superusers (403) and otherwise deletes the user, whose items are removed by the cascade. The SPA shows a toast and logs out via `useAuth`.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/_layout/settings.tsx/UserSettings|UserSettings]]: Renders the My profile (`UserInformation`), Password (`ChangePassword`) and Danger zone (`DeleteAccount`) tabs once the current user is loaded. It slices the t…
2. [[symbols/frontend/src/components/UserSettings/DeleteAccount.tsx/DeleteAccount|DeleteAccount]]: Renders the "Delete Account" section text and the `DeleteConfirmation` trigger.
3. [[symbols/frontend/src/components/UserSettings/DeleteConfirmation.tsx/DeleteConfirmation|DeleteConfirmation]]: On confirm calls `UsersService.deleteUserMe` (`DELETE /users/me`), toasts success and runs `useAuth().logout()` (removes the token, goes to `/login`); invalida…
4. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUserMe.md|UsersService.deleteUserMe]]: DELETE `/api/v1/users/me`: deletes the current user's account (and their items); superusers are refused. Used by the DeleteConfirmation dialog in settings.
5. [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]]: Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credenti…
6. [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]]: DELETE `/users/me`: deletes the caller's account (their items go with it through the cascade); superusers get 403 so the system cannot lose its admin this way.
7. [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]: Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists);…
