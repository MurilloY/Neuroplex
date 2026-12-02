---
id: "symbol:backend/tests/api/routes/test_items.py#test_update_item_not_found"
type: "symbol"
kind: "function"
path: "backend/tests/api/routes/test_items.py"
lines: "100-111"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "test_update_item_not_found"
---

# test_update_item_not_found

**function** · lines 100-111 · in [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

PUT on a nonexistent item ID returns 404 "Item not found".

## Relationships

### Part of

- [[files/backend/tests/api/routes/test_items.py.md|backend/tests/api/routes/test_items.py]]

### Uses

- HTTP requests to: [[symbols/backend/app/api/routes/items.py/update_item|update_item]]
