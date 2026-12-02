---
id: "flow:admin-opens-the-users-page"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Admin opens the users page"
---

# Admin opens the users page

Visiting `/admin` runs a guard that fetches the current user and redirects non-superusers to `/`; the page then loads `GET /users/` (superuser-only dependency) and shows every user in the `DataTable`, flagging the admin's own row.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/_layout/admin.tsx/Route|Route]]: Route `/_layout/admin` whose `beforeLoad` calls `UsersService.readUserMe` and redirects to `/` unless `is_superuser`; sets the page title.
2. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]]: GET `/api/v1/users/me`: returns the logged-in `UserPublic`. `useAuth` uses it as the `currentUser` query.
3. [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]: GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
4. [[symbols/frontend/src/routes/_layout/admin.tsx/Admin|Admin]]: Admin page body: "Users" heading, the `AddUser` dialog trigger and the users table.
5. [[symbols/frontend/src/routes/_layout/admin.tsx/UsersTableContent|UsersTableContent]]: Suspends on the `["users"]` query (`UsersService.readUsers`, skip 0, limit 100), adds an `isCurrentUser` flag to each row and renders the admin `columns` in a…
6. [[symbols/frontend/src/routes/_layout/admin.tsx/getUsersQueryOptions|getUsersQueryOptions]]: React Query options for the admin list: key `["users"]`, fetching `UsersService.readUsers` with skip 0 and limit 100.
7. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUsers.md|UsersService.readUsers]]: GET `/api/v1/users/` with `skip`/`limit` query (superuser only); returns `UsersPublic`. Feeds the admin users table.
8. [[symbols/backend/app/api/deps.py/get_current_active_superuser|get_current_active_superuser]]: Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to…
9. [[symbols/backend/app/api/routes/users.py/read_users|read_users]]: GET `/users/?skip&limit` (superuser only): returns `UsersPublic`, newest first, with the total user count.
10. [[symbols/frontend/src/components/Common/DataTable.tsx/DataTable|DataTable]]: Renders headers and rows with `flexRender`, a "No results found." row when empty, and, only when there is more than one page, a footer with the visible range,…
