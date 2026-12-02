---
id: "symbol:backend/tests/api/routes/test_items.py#test_read_item"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "27-40"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_read_item"
---

# test_read_item

**function** · lines 27-40 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

Superuser reads an item created via `create_random_item` and gets its fields back.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/item.py/create_random_item|create_random_item]]
- HTTP requests to: [[symbols/backend/app/api/routes/items.py/read_item|read_item]]
