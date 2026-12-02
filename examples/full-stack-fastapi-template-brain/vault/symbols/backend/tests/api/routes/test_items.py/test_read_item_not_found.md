---
id: "symbol:backend/tests/api/routes/test_items.py#test_read_item_not_found"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "43-52"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_read_item_not_found"
---

# test_read_item_not_found

**function** · lines 43-52 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

GET `/items/{random uuid}` as superuser returns 404 "Item not found".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/read_item|read_item]]
