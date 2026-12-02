---
id: "symbol:scripts/prepare_release.py#update_release_notes"
type: "symbol"
kind: "function"
path: "scripts/prepare_release.py"
lines: "42-69"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "update_release_notes"
---

# update_release_notes

**function** · lines 42-69 · in [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

Validates the file starts with `# Release Notes` / `## Latest Changes`, that the new version does not exist and is greater than the current one, and that Latest Changes is non-empty; then inserts a `## <version> (<date>)` heading right after an emptied Latest Changes header.

## Relationships

### Part of

- [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

### Uses

- Calls: [[symbols/scripts/prepare_release.py/get_current_version|get_current_version]], [[symbols/scripts/prepare_release.py/parse_version|parse_version]]

### Used by

- Called by: [[symbols/scripts/prepare_release.py/prepare_release|prepare_release]]

### Concepts

- [[concepts/release-management|Release management]]
