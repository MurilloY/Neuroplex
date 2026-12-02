---
id: "symbol:backend/app/crud.py#get_user_by_email"
type: "symbol"
kind: "function"
path: "backend/app/crud.py"
lines: "34-37"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_user_by_email"
---

# get_user_by_email

**function** · lines 34-37 · in [[files/backend/app/crud.py.md|backend/app/crud.py]]

Returns the `User` whose email matches exactly, or None. Used for login, duplicate-email checks and password recovery.

## Relationships

### Part of

- [[files/backend/app/crud.py.md|backend/app/crud.py]]

### Used by

- Called by: [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]], [[symbols/backend/app/crud.py/authenticate|authenticate]], [[symbols/backend/tests/api/routes/test_users.py/test_create_user_new_email|test_create_user_new_email]], [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]], [[symbols/backend/app/api/routes/users.py/create_user|create_user]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_as_superuser|test_get_existing_user_as_superuser]], [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]], [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]], [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_current_user|test_get_existing_user_current_user]], [[symbols/backend/app/api/routes/users.py/register_user|register_user]], [[symbols/backend/app/api/routes/users.py/update_user|update_user]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_current_super_user_error|test_delete_user_current_super_user_error]]

### Flows

- [[flows/admin-creates-a-user|Admin creates a user]] (step 5)
- [[flows/sign-up|Sign up]] (step 5)
- [[flows/log-in|Log in]] (step 6)
