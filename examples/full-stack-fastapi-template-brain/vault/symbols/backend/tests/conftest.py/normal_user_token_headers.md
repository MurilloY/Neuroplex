---
id: "symbol:backend/tests/conftest.py#normal_user_token_headers"
type: "symbol"
kind: "function"
path: "backend/tests/conftest.py"
lines: "38-42"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "normal_user_token_headers"
---

# normal_user_token_headers

**function** · lines 38-42 · in [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

Module-scoped bearer headers for `settings.EMAIL_TEST_USER`, creating that user or resetting its password via `authentication_token_from_email`.

## Relationships

### Part of

- [[files/backend/tests/conftest.py.md|backend/tests/conftest.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/user.py/authentication_token_from_email|authentication_token_from_email]]
