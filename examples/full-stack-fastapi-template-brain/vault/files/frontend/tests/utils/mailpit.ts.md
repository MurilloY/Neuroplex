---
id: "file:frontend/tests/utils/mailpit.ts"
type: "file"
path: "frontend/tests/utils/mailpit.ts"
tags:
  - "neuroplex/file"
aliases:
  - "mailpit.ts"
---

# frontend/tests/utils/mailpit.ts

Polls the Mailpit test mail server's API to fetch the HTML of the latest email matching a search query (used by password-recovery tests).

## Relationships

### Contains

- `EmailSummary` (type, L3-5)
- [[symbols/frontend/tests/utils/mailpit.ts/waitForEmailHtml|waitForEmailHtml]] (function, L7-46)

### Part of

- [[modules/frontend/tests/utils|frontend/tests/utils]]

### Uses

- Imports: [[packages/@playwright/test|@playwright/test]]

### Used by

- Imported by: [[files/frontend/tests/reset-password.spec.ts.md|frontend/tests/reset-password.spec.ts]]
