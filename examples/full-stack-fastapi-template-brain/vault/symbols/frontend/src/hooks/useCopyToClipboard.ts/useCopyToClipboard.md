---
id: "symbol:frontend/src/hooks/useCopyToClipboard.ts#useCopyToClipboard"
type: "symbol"
kind: "function"
path: "frontend/src/hooks/useCopyToClipboard.ts"
lines: "8-32"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "useCopyToClipboard"
---

# useCopyToClipboard

**function** · lines 8-32 · in [[files/frontend/src/hooks/useCopyToClipboard.ts.md|frontend/src/hooks/useCopyToClipboard.ts]]

Returns `[copiedText, copy]`; `copy(text)` writes to the clipboard, resolves to true on success, and clears `copiedText` after 2 s so UIs can show a temporary "copied" state.

## Relationships

### Part of

- [[files/frontend/src/hooks/useCopyToClipboard.ts.md|frontend/src/hooks/useCopyToClipboard.ts]]

### Used by

- Called by: [[symbols/frontend/src/components/Items/columns.tsx/CopyId|CopyId]]
