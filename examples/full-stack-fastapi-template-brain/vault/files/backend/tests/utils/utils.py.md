---
id: "file:backend/tests/utils/utils.py"
type: "file"
path: "backend/tests/utils/utils.py"
tags:
  - "neuroplex/file"
aliases:
  - "utils.py"
---

# backend/tests/utils/utils.py

Random data generators (`random_lower_string`, `random_email`) and the superuser login helper used by the `superuser_token_headers` fixture.

## Relationships

### Contains

- `random_lower_string` (function, L9-10)
- `random_email` (function, L13-14)
- [[symbols/backend/tests/utils/utils.py/get_superuser_token_headers|get_superuser_token_headers]] (function, L17-26)

### Part of

- [[modules/backend/tests/utils|backend/tests/utils]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[packages/fastapi|fastapi]], [[packages/random|random]], [[packages/string|string]]

### Used by

- Imported by: [[files/backend/tests/api/routes/test_login.py.md|backend/tests/api/routes/test_login.py]], [[files/backend/tests/api/routes/test_users.py.md|backend/tests/api/routes/test_users.py]], [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]], [[files/backend/tests/crud/test_user.py.md|backend/tests/crud/test_user.py]], [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]], [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]
