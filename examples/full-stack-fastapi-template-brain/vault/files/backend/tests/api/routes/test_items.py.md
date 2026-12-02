---
id: "file:backend/tests/api/routes/test_items.py"
type: "file"
path: "backend/tests/api/routes/test_items.py"
tags:
  - "neuroplex/file"
aliases:
  - "test_items.py"
---

# backend/tests/api/routes/test_items.py

Tests for `/items` endpoints: superuser create/read/list/update/delete succeed, unknown IDs return 404 "Item not found", and a normal user touching someone else's item gets 403 "Not enough permissions".

## Relationships

### Contains

- [[symbols/backend/tests/api/routes/test_items.py/test_create_item|test_create_item]] (function, L10-24)
- [[symbols/backend/tests/api/routes/test_items.py/test_read_item|test_read_item]] (function, L27-40)
- [[symbols/backend/tests/api/routes/test_items.py/test_read_item_not_found|test_read_item_not_found]] (function, L43-52)
- [[symbols/backend/tests/api/routes/test_items.py/test_read_item_not_enough_permissions|test_read_item_not_enough_permissions]] (function, L55-65)
- [[symbols/backend/tests/api/routes/test_items.py/test_read_items|test_read_items]] (function, L68-79)
- [[symbols/backend/tests/api/routes/test_items.py/test_update_item|test_update_item]] (function, L82-97)
- [[symbols/backend/tests/api/routes/test_items.py/test_update_item_not_found|test_update_item_not_found]] (function, L100-111)
- [[symbols/backend/tests/api/routes/test_items.py/test_update_item_not_enough_permissions|test_update_item_not_enough_permissions]] (function, L114-126)
- [[symbols/backend/tests/api/routes/test_items.py/test_delete_item|test_delete_item]] (function, L129-139)
- [[symbols/backend/tests/api/routes/test_items.py/test_delete_item_not_found|test_delete_item_not_found]] (function, L142-151)
- [[symbols/backend/tests/api/routes/test_items.py/test_delete_item_not_enough_permissions|test_delete_item_not_enough_permissions]] (function, L154-164)

### Part of

- [[modules/backend/tests/api/routes|backend/tests/api/routes]]

### Uses

- Imports: [[files/backend/app/core/config.py.md|backend/app/core/config.py]], [[files/backend/tests/utils/item.py.md|backend/tests/utils/item.py]], [[packages/fastapi|fastapi]], [[packages/sqlmodel|sqlmodel]], [[packages/uuid|uuid]]
