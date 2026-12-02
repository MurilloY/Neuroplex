---
id: "flow:log-in"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Log in"
---

# Log in

The user submits email and password on `/login`; `useAuth`'s login mutation posts them as an OAuth2 form through the generated client, the backend authenticates (constant-time for unknown emails, rehashing legacy bcrypt) and returns a JWT, which the SPA stores in localStorage before navigating to `/`.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/login.tsx/Login|Login]]: Login form (fields `username`/`password` matching the OAuth2 form body); on submit calls `loginMutation.mutate`, which stores the token and navigates to `/`, o…
2. [[symbols/frontend/src/hooks/useAuth.ts/useAuth|useAuth]]: Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists);…
3. [[symbols/frontend/src/client/sdk.gen.ts/LoginService.loginAccessToken.md|LoginService.loginAccessToken]]: POST `/api/v1/login/access-token` with an `application/x-www-form-urlencoded` OAuth2 form (`username` = email, `password`); returns a `Token` whose `access_tok…
4. [[symbols/backend/app/api/routes/login.py/login_access_token|login_access_token]]: POST `/login/access-token`: takes an OAuth2 form (`username` = email), runs `crud.authenticate`, rejects bad credentials or inactive users with 400, and return…
5. [[symbols/backend/app/crud.py/authenticate|authenticate]]: Checks email + password and returns the user or None. If the email is unknown it still verifies against `DUMMY_HASH` so timing does not reveal which emails exi…
6. [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]]: Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.
7. [[symbols/backend/app/core/security.py/verify_password|verify_password]]: Verifies a plain password against a stored hash with pwdlib's `verify_and_update`, returning `(is_valid, new_hash_or_None)` so callers can persist an upgraded…
8. [[symbols/backend/app/core/security.py/create_access_token|create_access_token]]: Signs an HS256 JWT with `SECRET_KEY` containing `sub` (the user id as a string) and `exp` = now + `expires_delta`; returned by the login endpoint as the bearer…
