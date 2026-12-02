---
id: "symbol:scripts/prepare_release.py#get_current_version"
type: "symbol"
kind: "function"
path: "scripts/prepare_release.py"
lines: "26-30"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "get_current_version"
---

# get_current_version

**function** · lines 26-30 · in [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

Returns the first `## X.Y.Z` version heading in the release notes, or raises if none exists.

## Relationships

### Part of

- [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]

### Used by

- Called by: [[symbols/scripts/prepare_release.py/update_release_notes|update_release_notes]], [[symbols/scripts/prepare_release.py/prepare_release|prepare_release]], [[symbols/scripts/prepare_release.py/current_version|current_version]], [[symbols/scripts/prepare_release.py/release_notes|release_notes]]
