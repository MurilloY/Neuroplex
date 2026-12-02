---
id: "symbol:backend/app/crud.py#create_item"
type: "symbol"
kind: "function"
path: "backend/app/crud.py"
lines: "63-68"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "create_item"
---

# create_item

**function** · lines 63-68 · in [[files/backend/app/crud.py.md|backend/app/crud.py]]

Creates an `Item` from `ItemCreate` with `owner_id` set to the given user, commits and returns it. Currently only used by the test helper `create_random_item`; the `POST /items/` route performs the same insert inline.

## Relationships

### Part of

- [[files/backend/app/crud.py.md|backend/app/crud.py]]

### Used by

- Called by: [[symbols/backend/tests/utils/item.py/create_random_item|create_random_item]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
