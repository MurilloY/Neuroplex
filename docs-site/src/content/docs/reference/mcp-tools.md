---
title: MCP tools
description: Every tool the Neuroplex MCP server exposes, with its inputs.
---

`neuroplex serve` exposes these read-only tools. Wherever a tool takes a node (`id`, `from`, `to`), you can pass a node ID (`symbol:src/auth/login.ts#login`), a file or module path, or a symbol name.

| Tool | What it returns | Inputs |
|---|---|---|
| `ask` | **Best first call.** The relevant code with summaries, callers and callees, HTTP links, dependents, matching flows and concepts, and the key code. Usually enough to answer. | `question` |
| `overview` | Project summary, size, languages, core modules, concepts and flows. | none |
| `search` | Nodes found by name, path or meaning. | `query`, `types?`, `limit?` (default 8, max 50) |
| `explain` | A node with its summary, parent, children, what it uses and what uses it, concepts and flows. | `id` |
| `impact` | What may break if the node changes: transitive callers, importers, HTTP clients and dependents. | `id`, `depth?` (default 3, max 10) |
| `path` | The chain of calls, imports and HTTP requests connecting two nodes. | `from`, `to` |
| `neighbors` | Nodes directly connected to a node. | `id`, `direction?` (`in`, `out`, `both`), `edgeTypes?`, `depth?` (max 5) |
| `flow` | The ordered steps of an end-to-end flow. | `id` |
| `source` | Code of a file or symbol with line numbers, from the brain's copy of the repositories. Works for repositories not in your workspace. | `id`, `start?`, `end?` (at most 400 lines) |
| `status` | Indexed commit, how far behind the source it is, stale nodes and auto-sync settings. | none |

Every response includes `indexedCommit`. Nodes marked `stale: true` have AI-written summaries that may be outdated.

## Enrichment tools

These let an assistant write knowledge into the brain. They are off by default: turn them on with `neuroplex serve --enrich` (stdio) or `--allow-write` (HTTP).

| Tool | What it does | Inputs |
|---|---|---|
| `pending_tasks` | Lists missing or stale knowledge to fill in. | `limit?` (default 3), `phase?` (`modules`, `project`, `concepts`, `flows`) |
| `submit_task` | Records the result of a task: summaries, notes, tags, concepts, flows. | `taskId`, result |
