---
id: "file:frontend/src/client/core/params.gen.ts"
type: "file"
path: "frontend/src/client/core/params.gen.ts"
tags:
  - "neuroplex/file"
aliases:
  - "params.gen.ts"
---

# frontend/src/client/core/params.gen.ts

Maps flat SDK function arguments onto request slots (body, headers, path, query) using generated field descriptors; supports `$body_`-style prefixes for extra fields.

## Relationships

### Contains

- `Slot` (type, L3-3)
- [[symbols/frontend/src/client/core/params.gen.ts/Field|Field]] (type, L5-36)
- [[symbols/frontend/src/client/core/params.gen.ts/Fields|Fields]] (interface, L38-41)
- `FieldsConfig` (type, L43-43)
- `KeyMap` (type, L53-63)
- [[symbols/frontend/src/client/core/params.gen.ts/buildKeyMap|buildKeyMap]] (function, L65-88)
- [[symbols/frontend/src/client/core/params.gen.ts/Params|Params]] (interface, L90-95)
- `stripEmptySlots` (function, L97-103)
- [[symbols/frontend/src/client/core/params.gen.ts/buildClientParams|buildClientParams]] (function, L105-169)

### Part of

- [[modules/frontend/src/client/core|frontend/src/client/core]]

### Used by

- Imported by: [[files/frontend/src/client/client/index.ts.md|frontend/src/client/client/index.ts]]
