---
title: Troubleshooting
description: Fixes for the problems people run into most.
---

## Install

### `npx` or `neuroplex` "cannot be loaded because running scripts is disabled" (Windows)

PowerShell blocks the `.ps1` shims npm installs. Either call the `.cmd` shim, which needs no policy change:

```powershell
npx.cmd neuroplex init
neuroplex.cmd status
```

or allow signed scripts for your user once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### "Unsupported engine" or syntax errors on start

Neuroplex needs **Node.js 20 or newer**. Check with `node --version` and upgrade from [nodejs.org](https://nodejs.org) or your version manager.

### `neuroplex: command not found` after a global install

npm's global folder is not on your `PATH`. Run `npm prefix -g` and add its `bin` folder (or the folder itself on Windows) to `PATH`, or use `npx neuroplex` instead.

## The assistant ignores the brain

- **Restart the session.** MCP servers are loaded when a session starts.
- **Check it is registered.** In Claude Code, `claude mcp list` should show it. Otherwise run `neuroplex connect --brain ../your-project-brain`.
- **Add the guidance note.** Assistants often grep anyway when a server is merely available. `neuroplex connect` adds a short "use the brain first" block to `CLAUDE.md`; for other assistants, copy it into their instructions file. See [Connect your AI](/start/connect/#tell-the-assistant-to-use-it).

## Answers look outdated

Run `neuroplex status --brain ../your-project-brain`. It shows the indexed commit, how far behind the source it is and which nodes are stale. Then run `/neuroplex-update` or `neuroplex update`. See [Keep it fresh](/guides/keep-fresh/).

## A file or folder is missing from the graph

Check `scan.include` and `scan.exclude` with `neuroplex config get scan`. Git-ignored files are skipped, and so are dependency and build folders such as `node_modules/`, `vendor/`, `target/` and `.venv/`. Files in languages Neuroplex does not parse yet show up only as files. See [Supported languages](/reference/languages/).

## Shared brain over HTTP

| Symptom | Check |
|---|---|
| `401 Unauthorized` | The client must send `Authorization: Bearer <token>` matching `NEUROPLEX_TOKEN`. |
| `405 Method not allowed` on `GET /mcp` | Expected: the server only accepts `POST`. Use a client with Streamable HTTP support. |
| Is it up? | `curl https://your-host/health` returns the project, the indexed commit and the version. |

More in [Shared brain for a team](/team/shared-brain/#6-troubleshooting).

## Still stuck?

[Open an issue](https://github.com/MurilloY/Neuroplex/issues/new/choose) with the command you ran, what you expected and what happened, plus `neuroplex --version` and your OS.
