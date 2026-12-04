---
title: Install the CLI
description: Install neuroplex globally, run it with npx, or set it up step by step.
---

The `neuroplex` npm package is the CLI and the MCP server, and it ships the Claude Code skills. It needs **Node.js 20 or newer**.

```bash
npm install -g neuroplex
neuroplex --version
```

## Without installing

Every command also works through `npx`:

```bash
npx neuroplex init
```

## Step by step

`neuroplex init` and the `/neuroplex` skill cover these steps. You can run them one by one:

```bash
neuroplex install                                    # /neuroplex and /neuroplex-update skills for Claude Code
neuroplex scan .                                     # structural graph into ../your-project-brain
neuroplex tasks --brain ../your-project-brain        # AI enrichment: read the code, answer with `neuroplex write`
neuroplex build --brain ../your-project-brain --git  # notes, Obsidian vault, commit
neuroplex connect --brain ../your-project-brain      # register the MCP server in Claude Code
```

## For you or for the project

`install` and `connect` take `--scope`:

| Scope | `install` puts the skills in | `connect` registers the server in |
|---|---|---|
| `user` (default) | `~/.claude/skills` | your Claude Code config, for every project |
| `project` | `.claude/skills` in the project | the project's `.mcp.json`, so the whole team gets it |

## Where the brain goes

The brain defaults to a sibling folder named `<project-folder>-brain`. Pass `--brain <dir>` to `init` or `scan` to put it elsewhere.
