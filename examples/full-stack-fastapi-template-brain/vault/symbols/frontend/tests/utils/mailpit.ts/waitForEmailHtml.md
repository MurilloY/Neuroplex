---
id: "symbol:frontend/tests/utils/mailpit.ts#waitForEmailHtml"
type: "symbol"
kind: "function"
path: "frontend/tests/utils/mailpit.ts"
lines: "7-46"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "waitForEmailHtml"
---

# waitForEmailHtml

**function** · lines 7-46 · in [[files/frontend/tests/utils/mailpit.ts.md|frontend/tests/utils/mailpit.ts]]

Searches `MAILPIT_HOST/api/v1/search` every 100 ms until a message matches `query`, then returns its HTML from `/view/<ID>.html`; throws on timeout (default 5 s) or if the HTML cannot be fetched.

## Relationships

### Part of

- [[files/frontend/tests/utils/mailpit.ts.md|frontend/tests/utils/mailpit.ts]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]
