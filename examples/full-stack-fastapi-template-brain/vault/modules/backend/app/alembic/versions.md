---
id: "module:backend/app/alembic/versions"
type: "module"
path: "backend/app/alembic/versions"
tags:
  - "neuroplex/module"
  - "database"
  - "migrations"
aliases:
  - "versions"
---

# backend/app/alembic/versions

The migration history of the `user` and `item` tables, in order: initial integer-keyed tables -> VARCHAR(255) limits -> switch all IDs to UUIDs -> `ON DELETE CASCADE` from items to users -> `created_at` timestamps. Each migration mirrors a change in `app/models.py`.

## Relationships

### Contains

- [[files/backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py.md|backend/app/alembic/versions/1a31ce608336_add_cascade_delete_relationships.py]]
- [[files/backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py.md|backend/app/alembic/versions/9c0a54914c78_add_max_length_for_string_varchar_.py]]
- [[files/backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py.md|backend/app/alembic/versions/d98dd8ec85a3_edit_replace_id_integers_in_all_models_.py]]
- [[files/backend/app/alembic/versions/e2412789c190_initialize_models.py.md|backend/app/alembic/versions/e2412789c190_initialize_models.py]]
- [[files/backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py.md|backend/app/alembic/versions/fe56fa70289e_add_created_at_to_user_and_item.py]]

### Part of

- [[modules/backend/app/alembic|backend/app/alembic]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
