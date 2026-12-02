---
id: "flow:admin-creates-a-user"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Admin creates a user"
---

# Admin creates a user

A superuser fills the Add User dialog (email, password, role and active flags); `POST /users/` is guarded by the superuser dependency, rejects duplicate emails, creates the user with a hashed password and, when SMTP is configured, emails the new-account template with the credentials. The `users` query is then invalidated.

## Relationships

### Steps

1. [[symbols/frontend/src/components/Admin/AddUser.tsx/AddUser|AddUser]]: Dialog component whose form requires a valid email, a password of at least 8 chars matching its confirmation, and has `is_superuser`/`is_active` checkboxes (bo…
2. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.createUser.md|UsersService.createUser]]: POST `/api/v1/users/` with a `UserCreate` body (superuser only); the backend also emails the new account details when SMTP is configured. Used by the admin Add…
3. [[symbols/backend/app/api/deps.py/get_current_active_superuser|get_current_active_superuser]]: Dependency built on `CurrentUser` that raises 403 "The user doesn't have enough privileges" unless `is_superuser` is true; attached via `dependencies=[...]` to…
4. [[symbols/backend/app/api/routes/users.py/create_user|create_user]]: POST `/users/` (superuser only): rejects duplicate emails with 400, creates the user from `UserCreate` (flags included) and, when emails are enabled, sends the…
5. [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]: Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
6. [[symbols/backend/app/crud.py/create_user|create_user]]: Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed r…
7. [[symbols/backend/app/utils.py/generate_new_account_email|generate_new_account_email]]: Builds the welcome email sent when an admin creates a user, including the username, the plain password chosen by the admin and a link to the frontend (`new_acc…
8. [[symbols/backend/app/utils.py/render_email_template|render_email_template]]: Reads an HTML file from `app/email-templates` (compiled from the react-email package) and renders it with Jinja2 using the given context.
9. [[symbols/backend/app/utils.py/send_email|send_email]]: Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must chec…
