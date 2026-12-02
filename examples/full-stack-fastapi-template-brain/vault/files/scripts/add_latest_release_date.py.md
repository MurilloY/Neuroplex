---
id: "file:scripts/add_latest_release_date.py"
type: "file"
path: "scripts/add_latest_release_date.py"
tags:
  - "neuroplex/file"
aliases:
  - "add_latest_release_date.py"
---

# scripts/add_latest_release_date.py

Script that appends today's date to the most recent `## X.Y.Z` heading in `release-notes.md` if it has none.

## Relationships

### Contains

- `RELEASE_NOTES_FILE` (variable, L7-7)
- `RELEASE_HEADER_PATTERN` (variable, L8-8)
- [[symbols/scripts/add_latest_release_date.py/main|main]] (function, L11-36)

### Part of

- [[modules/scripts|scripts]]

### Uses

- Imports: [[packages/datetime|datetime]], [[packages/re|re]], [[packages/sys|sys]]

### Concepts

- [[concepts/release-management|Release management]]
