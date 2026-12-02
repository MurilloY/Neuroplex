---
id: "file:backend/tests/api/routes/test_login.py"
type: "file"
path: "backend/tests/api/routes/test_login.py"
tags:
  - "neuroplex/file"
aliases:
  - "test_login.py"
---

# backend/tests/api/routes/test_login.py

Tests for authentication endpoints: token issue and rejection, token test, password recovery's generic response, reset with valid/invalid tokens, and transparent password-hash upgrades on login.

## Relationships

### Contains

- [[symbols/backend/tests/api/routes/test_login.py/test_get_access_token|test_get_access_token]] (function, L16-25)
- [[symbols/backend/tests/api/routes/test_login.py/test_get_access_token_incorrect_password|test_get_access_token_incorrect_password]] (function, L28-34)
- [[symbols/backend/tests/api/routes/test_login.py/test_use_access_token|test_use_access_token]] (function, L37-46)
- [[symbols/backend/tests/api/routes/test_login.py/test_recovery_password|test_recovery_password]] (function, L49-64)
- [[symbols/backend/tests/api/routes/test_login.py/test_recovery_password_user_not_exits|test_recovery_password_user_not_exits]] (function, L67-79)
- [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]] (function, L82-110)
- [[symbols/backend/tests/api/routes/test_login.py/test_reset_password_invalid_token|test_reset_password_invalid_token]] (function, L113-126)
- [[symbols/backend/tests/api/routes/test_login.py/test_login_with_bcrypt_password_upgrades_to_argon2|test_login_with_bcrypt_password_upgrades_to_argon2]] (function, L129-162)
- [[symbols/backend/tests/api/routes/test_login.py/test_login_with_argon2_password_keeps_hash|test_login_with_argon2_password_keeps_hash]] (function, L165-191)

### Part of

- [[modules/backend/tests/api/routes|backend/tests/api/routes]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]], [[packages/fastapi|fastapi]], [[packages/pwdlib|pwdlib]], [[packages/sqlmodel|sqlmodel]], [[packages/unittest|unittest]]
