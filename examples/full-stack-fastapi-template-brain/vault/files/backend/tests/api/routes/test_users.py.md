---
id: "file:backend/tests/api/routes/test_users.py"
type: "file"
path: "backend/tests/api/routes/test_users.py"
tags:
  - "neuroplex/file"
aliases:
  - "test_users.py"
---

# backend/tests/api/routes/test_users.py

Tests for `/users` endpoints: `/me` read/update/password/delete, public signup, superuser list/create/read/update/delete, and the expected 400/403/404/409 errors for duplicates, missing users, insufficient privileges and self-deletion.

## Relationships

### Contains

- [[symbols/backend/tests/api/routes/test_users.py/test_get_users_superuser_me|test_get_users_superuser_me]] (function, L15-23)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_users_normal_user_me|test_get_users_normal_user_me]] (function, L26-34)
- [[symbols/backend/tests/api/routes/test_users.py/test_create_user_new_email|test_create_user_new_email]] (function, L37-57)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_as_superuser|test_get_existing_user_as_superuser]] (function, L60-76)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_non_existing_user_as_superuser|test_get_non_existing_user_as_superuser]] (function, L79-87)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_current_user|test_get_existing_user_current_user]] (function, L90-114)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_permissions_error|test_get_existing_user_permissions_error]] (function, L117-129)
- [[symbols/backend/tests/api/routes/test_users.py/test_get_non_existing_user_permissions_error|test_get_non_existing_user_permissions_error]] (function, L132-143)
- [[symbols/backend/tests/api/routes/test_users.py/test_create_user_existing_username|test_create_user_existing_username]] (function, L146-162)
- [[symbols/backend/tests/api/routes/test_users.py/test_create_user_by_normal_user|test_create_user_by_normal_user]] (function, L165-176)
- [[symbols/backend/tests/api/routes/test_users.py/test_retrieve_users|test_retrieve_users]] (function, L179-198)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_user_me|test_update_user_me]] (function, L201-221)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me|test_update_password_me]] (function, L224-264)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me_incorrect_password|test_update_password_me_incorrect_password]] (function, L267-279)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_user_me_email_exists|test_update_user_me_email_exists]] (function, L282-297)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_password_me_same_password_error|test_update_password_me_same_password_error]] (function, L300-316)
- [[symbols/backend/tests/api/routes/test_users.py/test_register_user|test_register_user]] (function, L319-339)
- [[symbols/backend/tests/api/routes/test_users.py/test_register_user_already_exists_error|test_register_user_already_exists_error]] (function, L342-355)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_user|test_update_user]] (function, L358-381)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_user_not_exists|test_update_user_not_exists]] (function, L384-394)
- [[symbols/backend/tests/api/routes/test_users.py/test_update_user_email_exists|test_update_user_email_exists]] (function, L397-417)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me|test_delete_user_me]] (function, L420-448)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me_as_superuser|test_delete_user_me_as_superuser]] (function, L451-460)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_super_user|test_delete_user_super_user]] (function, L463-479)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_not_found|test_delete_user_not_found]] (function, L482-490)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_current_super_user_error|test_delete_user_current_super_user_error]] (function, L493-505)
- [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_without_privileges|test_delete_user_without_privileges]] (function, L508-521)

### Part of

- [[modules/backend/tests/api/routes|backend/tests/api/routes]]

### Uses

- Imports: [[files/backend/app/__init__.py.md|backend/app/__init__.py]], [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/app/core/security.py.md|backend/app/core/security.py]], [[files/backend/app/crud.py.md|backend/app/crud.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]], [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]], [[packages/fastapi|fastapi]], [[packages/sqlmodel|sqlmodel]], [[packages/unittest|unittest]], [[packages/uuid|uuid]]
