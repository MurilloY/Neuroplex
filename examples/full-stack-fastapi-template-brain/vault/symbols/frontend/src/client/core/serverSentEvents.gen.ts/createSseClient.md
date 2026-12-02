---
id: "symbol:frontend/src/client/core/serverSentEvents.gen.ts#createSseClient"
type: "symbol"
kind: "function"
path: "frontend/src/client/core/serverSentEvents.gen.ts"
lines: "82-242"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "createSseClient"
---

# createSseClient

**function** · lines 82-242 · in [[files/frontend/src/client/core/serverSentEvents.gen.ts.md|frontend/src/client/core/serverSentEvents.gen.ts]]

Opens a streaming fetch, parses `data:`/`event:`/`id:`/`retry:` lines into events (JSON-decoding data when possible), and on failure reconnects with `Last-Event-ID` and exponential backoff capped at 30 s until aborted or the retry limit is reached.

## Relationships

### Part of

- [[files/frontend/src/client/core/serverSentEvents.gen.ts.md|frontend/src/client/core/serverSentEvents.gen.ts]]

### Used by

- Called by: [[symbols/frontend/src/client/client/client.gen.ts/createClient|createClient]]
