---
id: "file:backend/app/core/security.py"
type: "file"
path: "backend/app/core/security.py"
tags:
  - "neuroplex/file"
  - "auth"
  - "jwt"
  - "passwords"
aliases:
  - "security.py"
---

# backend/app/core/security.py

Password hashing and access-token creation: a pwdlib `PasswordHash` that hashes with Argon2 but still verifies legacy bcrypt hashes, the HS256 `ALGORITHM` constant, `create_access_token` and `verify_password`/`get_password_hash`.

## Relationships

### Contains

- [[symbols/backend/app/core/security.py/ALGORITHM|ALGORITHM]] (variable, L19-19)
- [[symbols/backend/app/core/security.py/create_access_token|create_access_token]] (function, L22-26)
- [[symbols/backend/app/core/security.py/verify_password|verify_password]] (function, L29-32)
- [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]] (function, L35-36)

### Part of

- [[modules/backend/app/core|backend/app/core]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[packages/datetime|datetime]], [[packages/jwt|jwt]], [[packages/pwdlib|pwdlib]], [[packages/typing|typing]]

### Used by

- Imported by: [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]], [[files/backend/app/api/routes/private.py.md|backend/app/api/routes/private.py]], [[files/backend/app/api/routes/users.py.md|backend/app/api/routes/users.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]]

### Concepts

- [[concepts/password-hashing-and-rehash-on-login|Password hashing and rehash-on-login]]
