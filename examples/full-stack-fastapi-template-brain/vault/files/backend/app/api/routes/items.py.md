---
id: "file:backend/app/api/routes/items.py"
type: "file"
path: "backend/app/api/routes/items.py"
tags:
  - "neuroplex/file"
  - "items"
  - "ownership"
aliases:
  - "items.py"
---

# backend/app/api/routes/items.py

Items CRUD router under `/items` (tag `items`). Every endpoint requires a logged-in user; regular users only see and change their own items, superusers see and change all.

## Relationships

### Contains

- [[symbols/backend/app/api/routes/items.py/read_items|read_items]] (route, L13-45)
- [[symbols/backend/app/api/routes/items.py/read_item|read_item]] (route, L48-58)
- [[symbols/backend/app/api/routes/items.py/create_item|create_item]] (route, L61-72)
- [[symbols/backend/app/api/routes/items.py/update_item|update_item]] (route, L75-96)
- [[symbols/backend/app/api/routes/items.py/delete_item|delete_item]] (route, L99-113)

### Part of

- [[modules/backend/app/api/routes|backend/app/api/routes]]

### Uses

- Imports: [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]], [[files/backend/app/models.py.md|backend/app/models.py]], [[packages/fastapi|fastapi]], [[packages/sqlmodel|sqlmodel]], [[packages/typing|typing]], [[packages/uuid|uuid]]

### Used by

- Imported by: [[files/backend/app/api/main.py.md|backend/app/api/main.py]]

### Concepts

- [[concepts/items-and-ownership|Items and ownership]]
