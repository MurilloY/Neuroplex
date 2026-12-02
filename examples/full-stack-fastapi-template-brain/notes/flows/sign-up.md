# Sign up

A visitor fills the `/signup` form; `useAuth`'s signup mutation calls `POST /users/signup`, which rejects existing emails, converts `UserRegister` to a non-privileged `UserCreate` and stores the user with an Argon2 hash. The SPA then sends the user to `/login`.

## Steps

1. `SignUp` (frontend/src/routes/signup.tsx): Registration form; strips `confirm_password` and calls `signUpMutation.mutate`, which hits `POST /users/signup` and navigates to `/login` on success.
2. `useAuth` (frontend/src/hooks/useAuth.ts): Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists); `loginMutation` posts credentials to `LoginService.loginAccessToken`, stores `access_token` in localStorage and navigates to `/`; `signUpMutation` calls `UsersService.registerUser` then navigates to `/login` and invalidates the `users` query; `logout` removes the token and goes to `/login`. Errors are shown as toasts via `handleError`.
3. `UsersService.registerUser` (frontend/src/client/sdk.gen.ts): POST `/api/v1/users/signup` with `UserRegister`, no auth required. Used by `useAuth`'s signup mutation.
4. `register_user` (backend/app/api/routes/users.py): POST `/users/signup` (public): rejects existing emails with 400, converts `UserRegister` to `UserCreate` (so `is_superuser` stays false) and creates the user. No email is sent and no token is returned; the user logs in afterwards.
5. `get_user_by_email` (backend/app/crud.py): Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
6. `create_user` (backend/app/crud.py): Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed row. Used by signup, admin user creation and `init_db`.
7. `get_password_hash` (backend/app/core/security.py)
