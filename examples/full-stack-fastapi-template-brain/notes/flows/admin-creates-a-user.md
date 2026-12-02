# Admin creates a user

A superuser fills the Add User dialog (email, password, role and active flags); `POST /users/` is guarded by the superuser dependency, rejects duplicate emails, creates the user with a hashed password and, when SMTP is configured, emails the new-account template with the credentials. The `users` query is then invalidated.

## Steps

1. `AddUser` (frontend/src/components/Admin/AddUser.tsx): Dialog component whose form requires a valid email, a password of at least 8 chars matching its confirmation, and has `is_superuser`/`is_active` checkboxes (both unchecked by default, so new users are inactive unless ticked). Submits to `UsersService.createUser`; on success toasts, resets and closes; always invalidates `["users"]`. The backend may email the credentials to the new user.
2. `UsersService.createUser` (frontend/src/client/sdk.gen.ts): POST `/api/v1/users/` with a `UserCreate` body (superuser only); the backend also emails the new account details when SMTP is configured. Used by the admin AddUser dialog.
3. `get_current_active_superuser` (backend/app/api/deps.py): Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to admin-only routes.
4. `create_user` (backend/app/api/routes/users.py): POST `/users/` (superuser only): rejects duplicate emails with 400, creates the user from `UserCreate` (flags included) and, when emails are enabled, sends the new-account email containing the chosen password.
5. `get_user_by_email` (backend/app/crud.py): Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
6. `create_user` (backend/app/crud.py): Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed row. Used by signup, admin user creation and `init_db`.
7. `generate_new_account_email` (backend/app/utils.py): Builds the welcome email sent when an admin creates a user, including the username, the plain password chosen by the admin and a link to the frontend (`new_account.html`).
8. `render_email_template` (backend/app/utils.py): Reads an HTML file from `app/email-templates` (compiled from the react-email package) and renders it with Jinja2 using the given context.
9. `send_email` (backend/app/utils.py): Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must check it (or accept a failure) when SMTP is not configured.
