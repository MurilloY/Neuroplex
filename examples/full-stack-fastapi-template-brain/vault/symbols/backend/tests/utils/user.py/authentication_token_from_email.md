---
id: "symbol:backend/tests/utils/user.py#authentication_token_from_email"
type: "symbol"
kind: "function"
path: "backend/tests/utils/user.py"
lines: "30-49"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "authentication_token_from_email"
---

# authentication_token_from_email

**function** · lines 30-49 · in [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

Ensures a user with the given email exists (creating it, or resetting its password to a new random one) and returns login headers for it; backs the `normal_user_token_headers` fixture.

## Relationships

### Part of

- [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]

### Uses

- Calls: `random_lower_string`, [[symbols/backend/app/crud.py/get_user_by_email|get_user_by_email]], [[symbols/backend/app/models.py/UserCreate|UserCreate]], [[symbols/backend/app/crud.py/create_user|create_user]], [[symbols/backend/app/models.py/UserUpdate|UserUpdate]], [[symbols/backend/app/crud.py/update_user|update_user]], [[symbols/backend/tests/utils/user.py/user_authentication_headers|user_authentication_headers]]

### Used by

- Called by: [[symbols/backend/tests/conftest.py/normal_user_token_headers|normal_user_token_headers]]
