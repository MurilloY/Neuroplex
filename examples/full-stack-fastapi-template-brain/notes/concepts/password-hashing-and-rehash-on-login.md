# Password hashing and rehash-on-login

Passwords are hashed with Argon2 via pwdlib, which still verifies legacy bcrypt hashes and reports when a hash should be upgraded; `authenticate` saves the upgraded hash and verifies against a dummy hash for unknown emails to avoid timing-based user enumeration.

## Where it lives

- `backend/app/core/security.py`: Password hashing and access-token creation: a pwdlib `PasswordHash` that hashes with Argon2 but still verifies legacy bcrypt hashes, the HS256 `ALGORITHM` constant, `create_access_token` and `verify_password`/`get_password_hash`.
- `verify_password` (backend/app/core/security.py): Verifies a plain password against a stored hash with pwdlib's `verify_and_update`, returning `(is_valid, new_hash_or_None)` so callers can persist an upgraded hash (e.g. bcrypt to Argon2).
- `authenticate` (backend/app/crud.py): Checks email + password and returns the user or None. If the email is unknown it still verifies against `DUMMY_HASH` so timing does not reveal which emails exist; if pwdlib reports the stored hash needs upgrading (e.g. old bcrypt to Argon2) it saves the new hash.
- `create_user` (backend/app/crud.py): Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed row. Used by signup, admin user creation and `init_db`.
- `update_user` (backend/app/crud.py): Applies only the fields actually set on a `UserUpdate` to an existing user (`exclude_unset`), hashing `password` into `hashed_password` if present, then commits. Used by admin edits and the reset-password route.
- `update_password_me` (backend/app/api/routes/users.py): PATCH `/users/me/password`: checks `current_password` (400 "Incorrect password"), refuses a new password equal to the current one, then stores the new hash.
- `test_login_with_bcrypt_password_upgrades_to_argon2` (backend/tests/api/routes/test_login.py): Stores a legacy bcrypt hash directly, logs in through the API, and asserts the stored hash was rewritten as `$argon2...` and needs no further update.
- `test_authenticate_user_with_bcrypt_upgrades_to_argon2` (backend/tests/crud/test_user.py): A user stored with a bcrypt hash is authenticated by `crud.authenticate` and the hash is upgraded to Argon2 in the database.
