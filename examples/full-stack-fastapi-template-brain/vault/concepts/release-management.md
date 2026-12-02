---
id: "concept:release-management"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Release management"
---

# Release management

The template's own versioning: `release-notes.md` accumulates "Latest Changes" and the Typer scripts cut dated version sections and extract notes for GitHub releases.

## Relationships

### Members

- [[files/release-notes.md.md|release-notes.md]]: Changelog of the template with a "Latest Changes" section and dated version sections grouped by features, fixes, refactors, docs and internal changes; maintain…
- [[files/scripts/add_latest_release_date.py.md|scripts/add_latest_release_date.py]]: Script that appends today's date to the most recent `## X.Y.Z` heading in `release-notes.md` if it has none.
- [[files/scripts/prepare_release.py.md|scripts/prepare_release.py]]: Typer CLI for releases: `prepare <major|minor|patch>` turns the "Latest Changes" section into a new dated version section, `current-version` prints the latest…
- [[symbols/scripts/prepare_release.py/prepare_release|prepare_release]]: Reads the notes file, computes the bumped version, writes the updated notes and returns the new version.
- [[symbols/scripts/prepare_release.py/update_release_notes|update_release_notes]]: Validates the file starts with `# Release Notes` / `## Latest Changes`, that the new version does not exist and is greater than the current one, and that Lates…
