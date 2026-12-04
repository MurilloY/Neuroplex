---
title: Keep it fresh
description: Update the brain after the code changes, by hand or automatically.
---

## After you change the code

In Claude Code, run:

```text
/neuroplex-update
```

Or from the terminal:

```bash
neuroplex update --brain ../your-project-brain --git
```

`update` rescans this machine's checkout and rebuilds. Only changed code is re-summarized: AI knowledge whose code changed is marked stale and comes back as enrichment tasks. The MCP server picks up the new brain without a restart.

## Auto-sync

While `neuroplex serve` runs, the brain can follow the tracked branch of the source repository on its own:

```bash
neuroplex config set sync.autoSync true --brain ../your-project-brain
```

| Key | Default | Meaning |
|---|---|---|
| `sync.autoSync` | `false` | Check the tracked branch while the server runs. |
| `sync.intervalMinutes` | `5` | How often to check. |
| `sync.autoCommit` | `true` | Commit brain changes after each sync. |
| `sync.autoPush` | `false` | Push the brain repository after committing. |

The tracked branch is `source.branch` (default `main`). Run one sync by hand with `neuroplex sync`.

## Is it up to date?

```bash
neuroplex status --brain ../your-project-brain
```

It shows what the brain contains, the indexed commit, how far behind the source it is, and stale nodes. Over MCP, the `status` tool returns the same.
