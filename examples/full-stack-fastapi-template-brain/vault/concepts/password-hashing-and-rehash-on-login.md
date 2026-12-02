---
id: "concept:password-hashing-and-rehash-on-login"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Password hashing and rehash-on-login"
---

# Password hashing and rehash-on-login

Passwords are hashed with Argon2 via pwdlib, which still verifies legacy bcrypt hashes and reports when a hash should be upgraded; `authenticate` saves the upgraded hash and verifies against a dummy hash for unknown emails to avoid timing-based user enumeration.

## Relationships

### Members

- [[files/backend/app/core/security.py.md|backend/app/core/security.py]]: Password hashing and access-token creation: a pwdlib `PasswordHash` that hashes with Argon2 but still verifies legacy bcrypt hashes, the HS256 `ALGORITHM` cons…
- [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]: PATCH `/users/me/password`: checks `current_password` (400 "Incorrect password"), refuses a new password equal to the current one, then stores the new hash.
- [[symbols/backend/app/core/security.py/verify_password|verify_password]]: Verifies a plain password against a stored hash with pwdlib's `verify_and_update`, returning `(is_valid, new_hash_or_None)` so callers can persist an upgraded…
- [[symbols/backend/app/crud.py/authenticate|authenticate]]: Checks email + password and returns the user or None. If the email is unknown it still verifies against `DUMMY_HASH` so timing does not reveal which emails exi…
- [[symbols/backend/app/crud.py/create_user|create_user]]: Validates a `UserCreate` into a `User` row, replacing the plain password with an Argon2 hash from `get_password_hash`, then commits and returns the refreshed r…
- [[symbols/backend/app/crud.py/update_user|update_user]]: Applies only the fields actually set on a `UserUpdate` to an existing user (`exclude_unset`), hashing `password` into `hashed_password` if present, then commit…
- [[symbols/backend/tests/api/routes/test_login.py/test_login_with_bcrypt_password_upgrades_to_argon2|test_login_with_bcrypt_password_upgrades_to_argon2]]: Stores a legacy bcrypt hash directly, logs in through the API, and asserts the stored hash was rewritten as `$argon2...` and needs no further update.
- [[symbols/backend/tests/crud/test_user.py/test_authenticate_user_with_bcrypt_upgrades_to_argon2|test_authenticate_user_with_bcrypt_upgrades_to_argon2]]: A user stored with a bcrypt hash is authenticated by `crud.authenticate` and the hash is upgraded to Argon2 in the database.
