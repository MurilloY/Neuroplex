# Log in

The user submits email and password on `/login`; `useAuth`'s login mutation posts them as an OAuth2 form through the generated client, the backend authenticates (constant-time for unknown emails, rehashing legacy bcrypt) and returns a JWT, which the SPA stores in localStorage before navigating to `/`.

## Steps

1. `Login` (frontend/src/routes/login.tsx): Login form (fields `username`/`password` matching the OAuth2 form body); on submit calls `loginMutation.mutate`, which stores the token and navigates to `/`, or shows an error toast such as "Incorrect email or password".
2. `useAuth` (frontend/src/hooks/useAuth.ts): Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists); `loginMutation` posts credentials to `LoginService.loginAccessToken`, stores `access_token` in localStorage and navigates to `/`; `signUpMutation` calls `UsersService.registerUser` then navigates to `/login` and invalidates the `users` query; `logout` removes the token and goes to `/login`. Errors are shown as toasts via `handleError`.
3. `LoginService.loginAccessToken` (frontend/src/client/sdk.gen.ts): POST `/api/v1/login/access-token` with an `application/x-www-form-urlencoded` OAuth2 form (`username` = email, `password`); returns a `Token` whose `access_token` the app stores in localStorage. Called by `useAuth`'s login mutation.
4. `login_access_token` (backend/app/api/routes/login.py): POST `/login/access-token`: takes an OAuth2 form (`username` = email), runs `crud.authenticate`, rejects bad credentials or inactive users with 400, and returns a `Token` whose JWT `sub` is the user id, valid for `ACCESS_TOKEN_EXPIRE_MINUTES` (8 days). It is also the `tokenUrl` of the OAuth2 scheme used by Swagger UI.
5. `authenticate` (backend/app/crud.py): Checks email + password and returns the user or None. If the email is unknown it still verifies against `DUMMY_HASH` so timing does not reveal which emails exist; if pwdlib reports the stored hash needs upgrading (e.g. old bcrypt to Argon2) it saves the new hash.
6. `get_user_by_email` (backend/app/crud.py): Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
7. `verify_password` (backend/app/core/security.py): Verifies a plain password against a stored hash with pwdlib's `verify_and_update`, returning `(is_valid, new_hash_or_None)` so callers can persist an upgraded hash (e.g. bcrypt to Argon2).
8. `create_access_token` (backend/app/core/security.py): Signs an HS256 JWT with `SECRET_KEY` containing `sub` (the user id as a string) and `exp` = now + `expires_delta`; returned by the login endpoint as the bearer token.
