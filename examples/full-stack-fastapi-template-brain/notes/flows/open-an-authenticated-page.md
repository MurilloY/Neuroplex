# Open an authenticated page

Navigating to any page under the `_layout` group first checks that a token exists (else redirect to `/login`), then renders the sidebar, whose `useAuth` query loads the current user from `GET /users/me`; the backend decodes the JWT into the user. If the token is invalid the API answers 403 and the global React Query handler clears it and redirects to `/login`.

## Steps

1. `Route` (frontend/src/routes/_layout.tsx): Route `/_layout` whose `beforeLoad` throws a redirect to `/login` if `isLoggedIn()` is false, protecting `/`, `/items`, `/admin` and `/settings`.
2. `isLoggedIn` (frontend/src/hooks/useAuth.ts)
3. `Layout` (frontend/src/routes/_layout.tsx): Authenticated shell: `SidebarProvider` with `AppSidebar`, and a `SidebarInset` containing a header with the sidebar trigger, the page `Outlet` and the `Footer`.
4. `AppSidebar` (frontend/src/components/Sidebar/AppSidebar.tsx): Icon-collapsible sidebar; shows Dashboard (`/`) and Items (`/items`) for everyone and adds Admin (`/admin`) when `currentUser.is_superuser`. Hiding the link is only cosmetic; the admin route and API enforce the rule.
5. `useAuth` (frontend/src/hooks/useAuth.ts): Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists); `loginMutation` posts credentials to `LoginService.loginAccessToken`, stores `access_token` in localStorage and navigates to `/`; `signUpMutation` calls `UsersService.registerUser` then navigates to `/login` and invalidates the `users` query; `logout` removes the token and goes to `/login`. Errors are shown as toasts via `handleError`.
6. `UsersService.readUserMe` (frontend/src/client/sdk.gen.ts): GET `/api/v1/users/me`: returns the logged-in `UserPublic`. `useAuth` uses it as the `currentUser` query.
7. `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
8. `read_user_me` (backend/app/api/routes/users.py): GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
9. `handleApiError` (frontend/src/main.tsx)
