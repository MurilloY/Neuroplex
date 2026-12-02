---
id: "symbol:backend/app/models.py#User"
type: "symbol"
kind: "class"
path: "backend/app/models.py"
lines: "51-55"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "User"
---

# User

**class** · lines 51-55 · in [[files/backend/app/models.py.md|backend/app/models.py]]

The `user` database table: UUID primary key, `hashed_password`, `created_at` timestamp and an `items` relationship with `cascade_delete=True`, so deleting a user removes their items.

## Relationships

### Part of

- [[files/backend/app/models.py.md|backend/app/models.py]]

### Uses

- Extends: [[symbols/backend/app/models.py/UserBase|UserBase]]

### Used by

- Called by: [[symbols/backend/app/api/routes/private.py/create_user|create_user]], [[symbols/backend/tests/crud/test_user.py/test_authenticate_user_with_bcrypt_upgrades_to_argon2|test_authenticate_user_with_bcrypt_upgrades_to_argon2]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_bcrypt_password_upgrades_to_argon2|test_login_with_bcrypt_password_upgrades_to_argon2]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_argon2_password_keeps_hash|test_login_with_argon2_password_keeps_hash]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
- [[concepts/user-accounts-and-self-service|User accounts and self-service]]
