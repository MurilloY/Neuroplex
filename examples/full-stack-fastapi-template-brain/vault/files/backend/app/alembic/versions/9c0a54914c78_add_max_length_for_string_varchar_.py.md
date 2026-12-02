---
id: "file:backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py"
type: "file"
path: "backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py"
tags:
  - "neuroplex/file"
aliases:
  - "9c0a54914c78_add_max_length_for_string_varchar_.py"
---

# backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py

Migration limiting `user.email`, `user.full_name`, `item.title` and `item.description` to VARCHAR(255), matching the `max_length=255` fields in the models.

## Relationships

### Contains

- [[symbols/backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py/upgrade|upgrade]] (function, L20-43)
- [[symbols/backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py/downgrade|downgrade]] (function, L46-69)

### Part of

- [[modules/backend/app/alembic/versions|backend/app/alembic/versions]]

### Uses

- Imports: [[packages/alembic|alembic]], [[packages/sqlalchemy|sqlalchemy]], [[packages/sqlmodel|sqlmodel]]
