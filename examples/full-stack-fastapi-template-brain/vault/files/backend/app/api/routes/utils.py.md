---
id: "file:backend/app/api/routes/utils.py"
type: "file"
path: "backend/app/api/routes/utils.py"
tags:
  - "neuroplex/file"
aliases:
  - "utils.py"
---

# backend/app/api/routes/utils.py

Utility router under `/utils` (tag `utils`): a superuser-only endpoint that sends a test email and an unauthenticated health check.

## Relationships

### Contains

- [[symbols/backend/app/api/routes/utils.py/test_email|test_email]] (route, L11-26)
- [[symbols/backend/app/api/routes/utils.py/health_check|health_check]] (route, L29-31)

### Part of

- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Uses

- Imports: [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[files/backend/app/utils.py.md|backend/app/utils.py]], [[packages/fastapi|fastapi]], [[packages/pydantic|pydantic]]

### Used by

- Imported by: [[files/backend/app/api/main.py.md|backend/app/api/main.py]]
