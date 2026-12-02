---
id: "symbol:backend/app/models.py#Item"
type: "symbol"
kind: "class"
path: "backend/app/models.py"
lines: "87-93"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "Item"
---

# Item

**class** · lines 87-93 · in [[files/backend/app/models.py.md|backend/app/models.py]]

The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.

## Relationships

### Part of

- [[files/backend/app/models.py.md|backend/app/models.py]]

### Uses

- Extends: [[symbols/backend/app/models.py/ItemBase|ItemBase]]

### Concepts

- [[concepts/database-schema-and-migrations|Database schema and migrations]]
- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/create-an-item|Create an item]] (step 6)
