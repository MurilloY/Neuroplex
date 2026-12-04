---
title: Configuration
description: The brain's neuroplex.json and the keys you can change.
---

Each brain has a `neuroplex.json`, committed with it. Change it with `neuroplex config set` or by hand. A JSON schema is published at [`schema/neuroplex.schema.json`](https://github.com/MurilloY/Neuroplex/blob/main/schema/neuroplex.schema.json).

```json title="neuroplex.json"
{
  "$schema": "https://raw.githubusercontent.com/MurilloY/Neuroplex/main/schema/neuroplex.schema.json",
  "version": 1,
  "source": {
    "name": "my-project",
    "remote": "https://github.com/acme/my-project.git",
    "branch": "main",
    "indexedCommit": "a1b2c3d4e5f6…"
  },
  "scan": {
    "include": ["src/**", "packages/**"],
    "exclude": ["**/*.test.*", "**/fixtures/**"],
    "languages": "auto"
  },
  "sync": {
    "autoSync": false,
    "intervalMinutes": 5,
    "autoCommit": true,
    "autoPush": false
  }
}
```

## Keys you can set

| Key | Meaning |
|---|---|
| `source.name` | Project name. |
| `source.remote` | Git URL of the code repository auto-sync follows. |
| `source.branch` | Tracked branch (default `main`). |
| `source.subdir` | Subfolder of the repository to scan. |
| `scan.include` | Glob patterns to scan. |
| `scan.exclude` | Glob patterns to skip. |
| `scan.languages` | `auto`, or a list of languages. |
| `enrich.language` | Language the AI writes summaries in. |
| `sync.autoSync` | Follow the tracked branch while `serve` runs. |
| `sync.intervalMinutes` | How often to check (default 5). |
| `sync.autoCommit` | Commit the brain after each sync (default `true`). |
| `sync.autoPush` | Push the brain after committing (default `false`). |

```bash
neuroplex config set scan.exclude '["**/*.test.*", "**/fixtures/**"]' --brain ../your-project-brain
neuroplex config get sync --brain ../your-project-brain
```

Machine-specific data, such as the path of your local checkout, lives in the git-ignored `.neuroplex/local.json`, so the committed config works for every teammate.
