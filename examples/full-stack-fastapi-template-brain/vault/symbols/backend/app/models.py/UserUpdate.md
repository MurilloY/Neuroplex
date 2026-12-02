---
id: "symbol:backend/app/models.py#UserUpdate"
type: "symbol"
kind: "class"
path: "backend/app/models.py"
lines: "32-37"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "UserUpdate"
---

# UserUpdate

**class** · lines 32-37 · in [[files/backend/app/models.py.md|backend/app/models.py]]

Admin update payload where every field (email, flags, full name, password) is optional; only set fields are applied by `crud.update_user`.

## Relationships

### Part of

- [[files/backend/app/models.py.md|backend/app/models.py]]

### Used by

- Called by: [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]], [[symbols/backend/tests/crud/test_user.py/test_update_user|test_update_user]], [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]

### Concepts

- [[concepts/superuser-administration|Superuser administration]]
