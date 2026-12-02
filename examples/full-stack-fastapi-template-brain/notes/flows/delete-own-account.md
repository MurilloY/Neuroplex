# Delete own account

In Settings > Danger zone the user confirms deletion; `DELETE /users/me` refuses superusers (403) and otherwise deletes the user, whose items are removed by the cascade. The SPA shows a toast and logs out via `useAuth`.

## Steps

1. `UserSettings` (frontend/src/routes/_layout/settings.tsx): Renders the My profile (`UserInformation`), Password (`ChangePassword`) and Danger zone (`DeleteAccount`) tabs once the current user is loaded. It slices the tabs for superusers, but `slice(0, 3)` keeps all three, so superusers still see Danger zone even though the backend refuses to let them delete themselves.
2. `DeleteAccount` (frontend/src/components/UserSettings/DeleteAccount.tsx): Renders the "Delete Account" section text and the `DeleteConfirmation` trigger.
3. `DeleteConfirmation` (frontend/src/components/UserSettings/DeleteConfirmation.tsx): On confirm calls `UsersService.deleteUserMe` (`DELETE /users/me`), toasts success and runs `useAuth().logout()` (removes the token, goes to `/login`); invalidates `["currentUser"]`. For superusers the API answers 403, which the global handler treats as a logout.
4. `UsersService.deleteUserMe` (frontend/src/client/sdk.gen.ts): DELETE `/api/v1/users/me`: deletes the current user's account (and their items); superusers are refused. Used by the DeleteConfirmation dialog in settings.
5. `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
6. `delete_user_me` (backend/app/api/routes/users.py): DELETE `/users/me`: deletes the caller's account (their items go with it through the cascade); superusers get 403 so the system cannot lose its admin this way.
7. `useAuth` (frontend/src/hooks/useAuth.ts): Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists); `loginMutation` posts credentials to `LoginService.loginAccessToken`, stores `access_token` in localStorage and navigates to `/`; `signUpMutation` calls `UsersService.registerUser` then navigates to `/login` and invalidates the `users` query; `logout` removes the token and goes to `/login`. Errors are shown as toasts via `handleError`.
