---
id: "module:backend/tests/utils"
type: "module"
path: "backend/tests/utils"
tags:
  - "neuroplex/module"
  - "fixtures"
  - "tests"
aliases:
  - "utils"
---

# backend/tests/utils

Fixture helpers for the backend pytest suite: random strings/emails, creating users and items directly through `crud`, and obtaining `Authorization: Bearer` headers by logging in through the real `/login/access-token` endpoint with FastAPI's `TestClient`.

## Relationships

### Contains

- [[files/backend/tests/utils/__init__.py.md|backend/tests/utils/__init__.py]]
- [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]]
- [[files/backend/tests/utils/user.py.md|backend/tests/utils/user.py]]
- [[files/backend/tests/utils/utils.py.md|backend/tests/utils/utils.py]]

### Part of

- [[modules/backend/tests|backend/tests]]

### Uses

- Depends on: [[modules/backend/app|backend/app]], [[modules/backend/app/api/routes|backend/app/api/routes]], [[modules/backend/app/core|backend/app/core]]

### Used by

- Depended on by: [[modules/backend/tests|backend/tests]], [[modules/backend/tests/api/routes|backend/tests/api/routes]], [[modules/backend/tests/crud|backend/tests/crud]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
