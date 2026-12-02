# Superuser administration

Users with `is_superuser` can list, create (optionally emailing credentials), edit and delete any user and see all items. The backend enforces it with the `get_current_active_superuser` dependency; the frontend hides the Admin link and guards `/admin`, and superusers cannot delete themselves.

## Where it lives

- `get_current_active_superuser` (backend/app/api/deps.py): Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to admin-only routes.
- `read_users` (backend/app/api/routes/users.py): GET `/users/?skip&limit` (superuser only): returns `UsersPublic`, newest first, with the total user count.
- `create_user` (backend/app/api/routes/users.py): POST `/users/` (superuser only): rejects duplicate emails with 400, creates the user from `UserCreate` (flags included) and, when emails are enabled, sends the new-account email containing the chosen password.
- `update_user` (backend/app/api/routes/users.py): PATCH `/users/{user_id}` (superuser only): 404 if the user does not exist, 409 on an email taken by someone else, then applies `UserUpdate` via `crud.update_user` (re-hashing a provided password).
- `delete_user` (backend/app/api/routes/users.py): DELETE `/users/{user_id}` (superuser only): 404 if missing, 403 if the superuser targets themself; bulk-deletes the user's items and then the user in one commit.
- `init_db` (backend/app/core/db.py): Ensures the superuser from `FIRST_SUPERUSER`/`FIRST_SUPERUSER_PASSWORD` exists, creating it via `crud.create_user` with `is_superuser=True` if not. It does not create tables; Alembic migrations do.
- `frontend/src/routes/_layout/admin.tsx`: `/admin` page for superusers: guards access by fetching the current user, lists all users in a `DataTable` (marking the current user) and offers the AddUser dialog.
- `frontend/src/components/Admin`: UI for superuser user management on the `/admin` page: the users table column definitions, a per-row actions menu, and dialogs to create, edit and delete users. Each dialog wraps a generated `UsersService` call in a React Query mutation, shows a toast and invalidates the `users` query so the table refreshes.
- `AddUser` (frontend/src/components/Admin/AddUser.tsx): Dialog component whose form requires a valid email, a password of at least 8 chars matching its confirmation, and has `is_superuser`/`is_active` checkboxes (both unchecked by default, so new users are inactive unless ticked). Submits to `UsersService.createUser`; on success toasts, resets and closes; always invalidates `["users"]`. The backend may email the credentials to the new user.
- `EditUser` (frontend/src/components/Admin/EditUser.tsx): Dropdown item opening a dialog to change email, full name, optional password (min 8, must match confirmation) and the superuser/active flags. Removes `confirm_password` and an empty password before calling `UsersService.updateUser`, then invalidates `["users"]`.
- `DeleteUser` (frontend/src/components/Admin/DeleteUser.tsx): Dropdown item that opens a destructive confirmation dialog; on confirm calls `UsersService.deleteUser({ path: { user_id } })`, toasts, calls `onSuccess` and invalidates all queries (users and items).
- `AppSidebar` (frontend/src/components/Sidebar/AppSidebar.tsx): Icon-collapsible sidebar; shows Dashboard (`/`) and Items (`/items`) for everyone and adds Admin (`/admin`) when `currentUser.is_superuser`. Hiding the link is only cosmetic; the admin route and API enforce the rule.
- `UserCreate` (backend/app/models.py): Admin-side user creation payload: `UserBase` plus a required `password` (8-128 chars); lets a superuser set `is_superuser`/`is_active` directly.
- `UserUpdate` (backend/app/models.py): Admin update payload where every field (email, flags, full name, password) is optional; only set fields are applied by `crud.update_user`.
