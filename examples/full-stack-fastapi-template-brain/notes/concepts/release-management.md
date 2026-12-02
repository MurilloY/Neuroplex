# Release management

The template's own versioning: `release-notes.md` accumulates "Latest Changes" and the Typer scripts cut dated version sections and extract notes for GitHub releases.

## Where it lives

- `scripts/prepare_release.py`: Typer CLI for releases: `prepare <major|minor|patch>` turns the "Latest Changes" section into a new dated version section, `current-version` prints the latest version, and `release-notes` prints that version's notes (used for GitHub release bodies).
- `prepare_release` (scripts/prepare_release.py): Reads the notes file, computes the bumped version, writes the updated notes and returns the new version.
- `update_release_notes` (scripts/prepare_release.py): Validates the file starts with `# Release Notes` / `## Latest Changes`, that the new version does not exist and is greater than the current one, and that Latest Changes is non-empty; then inserts a `## <version> (<date>)` heading right after an emptied Latest Changes header.
- `scripts/add_latest_release_date.py`: Script that appends today's date to the most recent `## X.Y.Z` heading in `release-notes.md` if it has none.
- `release-notes.md`: Changelog of the template with a "Latest Changes" section and dated version sections grouped by features, fixes, refactors, docs and internal changes; maintained by `scripts/prepare_release.py`.
