---
id: "flow:sign-up"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Sign up"
---

# Sign up

A visitor fills the `/signup` form; `useAuth`'s signup mutation calls `POST /users/signup`, which rejects existing emails, converts `UserRegister` to a non-privileged `UserCreate` and stores the user with an Argon2 hash. The SPA then sends the user to `/login`.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/signup.tsx/SignUp|SignUp]]: Registration form; strips `confirm_password` and calls `signUpMutation.mutate`, which hits `POST /users/signup` and navigates to `/login` on success.
2. [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]: Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists);…
3. [[symbols/frontend/src/client/sdk.gen.ts/UsersService.registerUser.md|UsersService.registerUser]]: POST `/api/v1/users/signup` with `UserRegister`, no auth required. Used by `useAuth`'s signup mutation.
4. [[symbols/backend/app/api/routes/users.py/register_user|register_user]]: POST `/users/signup` (public): rejects existing emails with 400, converts `UserRegister` to `UserCreate` (so `is_superuser` stays false) and creates the user.…
5. [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]: Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
6. [[symbols/backend/app/crud.py/create_user|create_user]]: Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed r…
7. [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]]: Hashes a plain password with the pwdlib `PasswordHash` (Argon2 by default); used whenever a password is created or changed.
