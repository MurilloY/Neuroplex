---
id: "symbol:scripts/prepare_release.py#prepare_release"
type: "symbol"
kind: "function"
path: "scripts/prepare_release.py"
lines: "91-100"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "prepare_release"
---

# prepare_release

**function** · lines 91-100 · in [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

Reads the notes file, computes the bumped version, writes the updated notes and returns the new version.

## Relationships

### Part of

- [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

### Uses

- Calls: [[symbols/scripts/prepare_release.py/bump_version|bump_version]], [[symbols/scripts/prepare_release.py/get_current_version|get_current_version]], [[symbols/scripts/prepare_release.py/update_release_notes|update_release_notes]]

### Used by

- Called by: [[symbols/scripts/prepare_release.py/prepare|prepare]]

### Concepts

- [[concepts/release-management|Release management]]
