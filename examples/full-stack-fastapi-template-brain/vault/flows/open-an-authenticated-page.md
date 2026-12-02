---
id: "flow:open-an-authenticated-page"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Open an authenticated page"
---

# Open an authenticated page

Navigating to any page under the `_layout` group first checks that a token exists (else redirect to `/login`), then renders the sidebar, whose `useAuth` query loads the current user from `GET /users/me`; the backend decodes the JWT into the user. If the token is invalid the API answers 403 and the global React Query handler clears it and redirects to `/login`.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/_layout.tsx/Route|Route]]: Route `/_layout` whose `beforeLoad` throws a redirect to `/login` if `isLoggedIn()` is false, protecting `/`, `/items`, `/admin` and `/settings`.
2. [[symbols/frontend/src/hooks/useAuth.ts/isLoggedIn|isLoggedIn]]: Returns true when an `access_token` is stored in localStorage; used synchronously by route guards and to enable the current-user query. It does not validate th…
3. [[symbols/frontend/src/routes/_layout.tsx/Layout|Layout]]: Authenticated shell: `SidebarProvider` with `AppSidebar`, and a `SidebarInset` containing a header with the sidebar trigger, the page `Outlet` and the `Footer`.
4. [[symbols/frontend/src/components/Sidebar/AppSidebar.tsx/AppSidebar|AppSidebar]]: Icon-collapsible sidebar; shows Dashboard (`/`) and Items (`/items`) for everyone and adds Admin (`/admin`) when `currentUser.is_superuser`. Hiding the link is…
5. [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]: Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists);…
6. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]]: GET `/api/v1/users/me`: returns the logged-in `UserPublic`. `useAuth` uses it as the `currentUser` query.
7. [[symbols/backend/app/api/deps.py/get_current_user|get_current_user]]: Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credenti…
8. [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]: GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
9. [[symbols/frontend/src/main.tsx/handleApiError|handleApiError]]: Global React Query error handler for queries and mutations: on an AxiosError with status 401 or 403 it removes `access_token` and hard-redirects to `/login`.
