---
id: "symbol:backend/tests/api/routes/test_login.py#test_reset_password"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_login.py"
lines: "82-110"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_reset_password"
---

# test_reset_password

**function** · lines 82-110 · in [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

Creates a user, signs a reset token with `generate_password_reset_token`, posts it to `/reset-password/` and verifies the stored hash now matches the new password.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]]

### Uses

- Calls: `random_email`, `random_lower_string`, [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]], [[symbols/backend/tests/utils/user.py/user_authentication_headers|user_authentication_headers]], [[symbols/backend/app/core/security.py/verify_password|verify_password]]
- HTTP requests to: [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]
