---
id: "symbol:backend/tests/api/routes/test_items.py#test_create_item"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "10-24"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_create_item"
---

# test_create_item

**function** · lines 10-24 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

Superuser POSTs an item to `/items/` and gets 200 with the same title/description plus `id` and `owner_id`.

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/create_item|create_item]]
