# Admin opens the users page

Visiting `/admin` runs a guard that fetches the current user and redirects non-superusers to `/`; the page then loads `GET /users/` (superuser-only dependency) and shows every user in the `DataTable`, flagging the admin's own row.

## Steps

1. `Route` (frontend/src/routes/_layout/admin.tsx): Route `/_layout/admin` whose `beforeLoad` calls `UsersService.readUserMe` and redirects to `/` unless `is_superuser`; sets the page title.
2. `UsersService.readUserMe` (frontend/src/client/sdk.gen.ts): GET `/api/v1/users/me`: returns the logged-in `UserPublic`. `useAuth` uses it as the `currentUser` query.
3. `read_user_me` (backend/app/api/routes/users.py): GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
4. `Admin` (frontend/src/routes/_layout/admin.tsx): Admin page body: "Users" heading, the `AddUser` dialog trigger and the users table.
5. `UsersTableContent` (frontend/src/routes/_layout/admin.tsx): Suspends on the `["users"]` query (`UsersService.readUsers`, skip 0, limit 100), adds an `isCurrentUser` flag to each row and renders the admin `columns` in a `DataTable`.
6. `getUsersQueryOptions` (frontend/src/routes/_layout/admin.tsx)
7. `UsersService.readUsers` (frontend/src/client/sdk.gen.ts): GET `/api/v1/users/` with `skip`/`limit` query (superuser only); returns `UsersPublic`. Feeds the admin users table.
8. `get_current_active_superuser` (backend/app/api/deps.py): Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to admin-only routes.
9. `read_users` (backend/app/api/routes/users.py): GET `/users/?skip&limit` (superuser only): returns `UsersPublic`, newest first, with the total user count.
10. `DataTable` (frontend/src/components/Common/DataTable.tsx): Renders headers and rows with `flexRender`, a "No results found." row when empty, and, only when there is more than one page, a footer with the visible range, a rows-per-page select (5/10/25/50) and first/previous/next/last buttons. Pagination is purely client-side over the rows it was given.
