---
id: "symbol:backend/app/api/deps.py#get_current_user"
type: "symbol"
kind: "function"
path: "backend/app/api/deps.py"
lines: "30-46"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_current_user"
---

# get_current_user

**function** · lines 30-46 · in [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]]

Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.

## Relationships

### Part of

- [[files/backend/app/api/deps.py.md|backend/app/api/deps.py]]

### Uses

- Calls: [[symbols/backend/app/models.py/TokenPayload|TokenPayload]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]
- [[concepts/database-schema-and-migrations|Database schema and migrations]]

### Flows

- [[flows/create-an-item|Create an item]] (step 4)
- [[flows/delete-own-account|Delete own account]] (step 5)
- [[flows/edit-an-item|Edit an item]] (step 5)
- [[flows/list-items|List items]] (step 6)
- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 7)
