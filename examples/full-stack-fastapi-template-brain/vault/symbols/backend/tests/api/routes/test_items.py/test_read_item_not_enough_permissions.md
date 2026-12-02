---
id: "symbol:backend/tests/api/routes/test_items.py#test_read_item_not_enough_permissions"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "55-65"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_read_item_not_enough_permissions"
---

# test_read_item_not_enough_permissions

**function** · lines 55-65 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

A normal user reading another user's item gets 403 "Not enough permissions".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/item.py/create_random_item|create_random_item]]
- HTTP requests to: [[symbols/backend/app/api/routes/items.py/read_item|read_item]]
