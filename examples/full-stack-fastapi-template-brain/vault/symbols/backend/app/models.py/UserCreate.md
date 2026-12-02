---
id: "symbol:backend/app/models.py#UserCreate"
type: "symbol"
kind: "class"
path: "backend/app/models.py"
lines: "21-22"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UserCreate"
---

# UserCreate

**class** · lines 21-22 · in [[files/backend/app/models.py.md|backend/app/models.py]]

Admin-side user creation payload: `UserBase` plus a required `password` (8-128 chars); lets a superuser set `is_superuser`/`is_active` directly.

## Relationships

### Part of

- [[files/backend/app/models.py.md|backend/app/models.py]]

### Uses

- Extends: [[symbols/backend/app/models.py/UserBase|UserBase]]

### Used by

- Called by: [[symbols/backend/tests/crud/test_user.py/test_create_user|test_create_user]], [[symbols/backend/tests/crud/test_user.py/test_authenticate_user|test_authenticate_user]], [[symbols/backend/tests/utils/user.py/create_random_user|create_random_user]], [[symbols/backend/app/core/db.py/init_db|init_db]], [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_active|test_check_if_user_is_active]], [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]], [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_active_inactive|test_check_if_user_is_active_inactive]], [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_superuser|test_check_if_user_is_superuser]], [[symbols/backend/tests/crud/test_user.py/test_check_if_user_is_superuser_normal_user|test_check_if_user_is_superuser_normal_user]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_as_superuser|test_get_existing_user_as_superuser]], [[symbols/backend/tests/crud/test_user.py/test_get_user|test_get_user]], [[symbols/backend/tests/crud/test_user.py/test_update_user|test_update_user]], [[symbols/backend/tests/api/routes/test_login.py/test_reset_password|test_reset_password]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_current_user|test_get_existing_user_current_user]], [[symbols/backend/tests/api/routes/test_users.py/test_create_user_existing_username|test_create_user_existing_username]], [[symbols/backend/tests/api/routes/test_users.py/test_retrieve_users|test_retrieve_users]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_me_email_exists|test_update_user_me_email_exists]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user|test_update_user]], [[symbols/backend/tests/api/routes/test_users.py/test_update_user_email_exists|test_update_user_email_exists]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me|test_delete_user_me]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_super_user|test_delete_user_super_user]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_without_privileges|test_delete_user_without_privileges]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
