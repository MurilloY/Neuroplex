---
id: "file:backend/tests/crud/test_user.py"
type: "file"
path: "backend/tests/crud/test_user.py"
tags:
  - "neuroplex/file"
aliases:
  - "test_user.py"
---

# backend/tests/crud/test_user.py

Tests for user creation, authentication (including legacy bcrypt rehash), default flags, lookup and update in `app.crud`.

## Relationships

### Contains

- [[symbols/backend/tests/crud/test_user.py/test_create_user|test_create_user]] (function, L11-17)
- [[symbols/backend/tests/crud/test_user.py/test_authenticate_user|test_authenticate_user]] (function, L20-27)
- [[symbols/backend/tests/crud/test_user.py/test_not_authenticate_user|test_not_authenticate_user]] (function, L30-34)
- [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_active|test_check_if_user_is_active]] (function, L37-42)
- [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_active_inactive|test_check_if_user_is_active_inactive]] (function, L45-50)
- [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_superuser|test_check_if_user_is_superuser]] (function, L53-58)
- [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_superuser_normal_user|test_check_if_user_is_superuser_normal_user]] (function, L61-66)
- [[symbols/backend/tests/crud/test_user.py/test_get_user|test_get_user]] (function, L69-77)
- [[symbols/backend/tests/crud/test_user.py/test_update_user|test_update_user]] (function, L80-93)
- [[symbols/backend/tests/crud/test_user.py/test_authenticate_user_with_bcrypt_upgrades_to_argon2|test_authenticate_user_with_bcrypt_upgrades_to_argon2]] (function, L96-130)

### Part of

- [[modules/backend/tests/crud|backend/tests/crud]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]], [[packages/fastapi|fastapi]], [[packages/pwdlib|pwdlib]], [[packages/sqlmodel|sqlmodel]]
