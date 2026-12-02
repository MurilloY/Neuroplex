---
id: "symbol:backend/tests/utils/item.py#create_random_item"
type: "symbol"
kind: "function"
path: "backend/tests/utils/item.py"
lines: "9-16"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_random_item"
---

# create_random_item

**function** · lines 9-16 · in [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]]

Creates a random user, then an item with random title/description for that owner via `crud.create_item`, and returns the `Item`.

## Relationships

### Part of

- [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/user.py/create_random_user|create_random_user]], `random_lower_string`, [[symbols/backend/app/models.py/ItemCreate|ItemCreate]], [[symbols/backend/app/crud.py/create_item|create_item]]

### Used by

- Called by: [[symbols/backend/tests/api/routes/test_items.py/test_read_item|test_read_item]], [[symbols/backend/tests/api/routes/test_items.py/test_read_item_not_enough_permissions|test_read_item_not_enough_permissions]], [[symbols/backend/tests/api/routes/test_items.py/test_read_items|test_read_items]], [[symbols/backend/tests/api/routes/test_items.py/test_update_item|test_update_item]], [[symbols/backend/tests/api/routes/test_items.py/test_update_item_not_enough_permissions|test_update_item_not_enough_permissions]], [[symbols/backend/tests/api/routes/test_items.py/test_delete_item|test_delete_item]], [[symbols/backend/tests/api/routes/test_items.py/test_delete_item_not_enough_permissions|test_delete_item_not_enough_permissions]]
