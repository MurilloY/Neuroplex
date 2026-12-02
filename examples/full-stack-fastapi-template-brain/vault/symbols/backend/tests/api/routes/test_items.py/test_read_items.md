---
id: "symbol:backend/tests/api/routes/test_items.py#test_read_items"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "68-79"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_read_items"
---

# test_read_items

**function** · lines 68-79 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

After creating two random items, the superuser's GET `/items/` returns at least two entries (superusers see all items).

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- Calls: [[symbols/backend/tests/utils/item.py/create_random_item|create_random_item]]
- HTTP requests to: [[symbols/backend/app/api/routes/items.py/read_items|read_items]]
