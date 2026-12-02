---
id: "symbol:backend/app/api/routes/items.py#read_items"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/items.py"
lines: "13-45"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "read_items"
---

# read_items

**route** · lines 13-45 · in [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

GET `/items/?skip&limit`: returns `ItemsPublic` ordered by `created_at` desc with a total `count`; superusers get every item, other users only items whose `owner_id` is theirs.

## Relationships

### Part of

- [[files/backend/app/api/routes/items.py.md|backend/app/api/routes/items.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/ItemsPublic|ItemsPublic]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/api/routes/test_items.py/test_read_items|test_read_items]], [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItems.md|ItemsService.readItems]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]

### Flows

- [[flows/list-items|List items]] (step 7)
