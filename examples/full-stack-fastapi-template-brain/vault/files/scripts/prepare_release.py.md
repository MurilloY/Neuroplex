---
id: "file:scripts/prepare_release.py"
type: "file"
path: "scripts/prepare_release.py"
tags:
  - "neuroplex/file"
aliases:
  - "prepare_release.py"
---

# scripts/prepare_release.py

Typer CLI for releases: `prepare <major|minor|patch>` turns the "Latest Changes" section into a new dated version section, `current-version` prints the latest version, and `release-notes` prints that version's notes (used for GitHub release bodies).

## Relationships

### Contains

- `RELEASE_NOTES_FILE` (variable, L10-10)
- `RELEASE_NOTES_HEADER` (variable, L11-11)
- `LATEST_CHANGES_HEADER` (variable, L12-12)
- `VERSION_HEADING_PATTERN` (variable, L13-13)
- [[symbols/scripts/prepare_release.py/parse_version|parse_version]] (function, L19-23)
- [[symbols/scripts/prepare_release.py/get_current_version|get_current_version]] (function, L26-30)
- [[symbols/scripts/prepare_release.py/bump_version|bump_version]] (function, L33-39)
- [[symbols/scripts/prepare_release.py/update_release_notes|update_release_notes]] (function, L42-69)
- [[symbols/scripts/prepare_release.py/get_release_notes_body|get_release_notes_body]] (function, L72-88)
- [[symbols/scripts/prepare_release.py/prepare_release|prepare_release]] (function, L91-100)
- [[symbols/scripts/prepare_release.py/prepare|prepare]] (route, L103-130)
- [[symbols/scripts/prepare_release.py/current_version|current_version]] (route, L133-150)
- [[symbols/scripts/prepare_release.py/release_notes|release_notes]] (route, L153-171)

### Part of

- [[modules/scripts|scripts]]

### Uses

- Imports: [[packages/datetime|datetime]], [[packages/pathlib|pathlib]], [[packages/re|re]], [[packages/typer|typer]], [[packages/typing|typing]]

### Concepts

- [[concepts/release-management|Release management]]
