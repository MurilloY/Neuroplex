# Neuroplex Architecture

> This document explains how Neuroplex is built and why. Everything described here is implemented, except where it says otherwise. For how to use it, see the [documentation](https://docs.neuroplex.dev); for what changed in each version, the [changelog](https://docs.neuroplex.dev/project/changelog/).

---

## 1. Goals

Neuroplex turns any codebase into a **persistent, queryable brain** for AI assistants:

- **Free core.** The CLI and MCP server need no paid API, no hosted service and no account.
- **Plug-and-play.** A user sends the repo link to their AI, and the AI installs everything.
- **AI-agnostic.** Any assistant that speaks MCP can use the brain.
- **Local-first.** Source code never leaves the user's machine unless they push it somewhere themselves.
- **Separate brain.** The knowledge graph lives in its own repository, versioned independently from the code.
- **Human-readable.** The brain is plain JSONL and Markdown: reviewable in a PR and browsable in Obsidian.

### Non-goals (for now)

- Replacing code search, LSPs or IDE indexing.
- Running an LLM ourselves. Neuroplex never calls a model API.

Hosting is optional and separate: [Neuroplex Cloud](https://docs.neuroplex.dev/team/cloud/) serves brains that people choose to upload, and nothing in this repository depends on it.

---

## 2. Core principle: two layers of knowledge

The key design decision is splitting the work between a deterministic tool and the user's own AI.

| Layer | What it captures | Who produces it | Cost |
|---|---|---|---|
| **Structural** | Files, modules, symbols (functions, classes, types), imports, calls, inheritance | The `neuroplex` CLI, by parsing code with tree-sitter | Free, fast, deterministic |
| **Semantic** | What a module does, why it exists, business concepts, end-to-end flows, gotchas | **The user's AI**, guided by the Neuroplex skill | Free for us: it runs on the subscription the user already has |

The CLI does the mechanical work and hands the AI a list of focused **enrichment tasks**. The AI does the reasoning and writes results back through the CLI. This is what keeps Neuroplex free while still producing a genuinely useful brain.

Every node records the provenance of its data (`structural` or `semantic`) and the content hash it was built from, so the system always knows what is stale.

---

## 3. Components

```
┌──────────────────────── Neuroplex (this repo) ────────────────────────┐
│                                                                        │
│  INSTALL.md          skills/               CLI (`neuroplex`)           │
│  (instructions  ──▶  (/neuroplex,     ──▶  scan · tasks · write ·      │
│   for AIs)            /neuroplex-update)   build · update · serve      │
│                                                                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ generates
                                    ▼
                    ┌──────────── my-project-brain/ ────────────┐
                    │  neuroplex.json   graph/   notes/   .mcp  │
                    └──────────────────────┬────────────────────┘
                                           │ served by `neuroplex serve`
                                           ▼
                                  MCP-compatible AI
```

| Component | Responsibility |
|---|---|
| **INSTALL.md** | Step-by-step instructions written *for AI assistants*: install the CLI, copy the skills, register the MCP server. |
| **Skills** | Prompts and workflows that teach the AI how to drive the CLI and do semantic enrichment well. |
| **CLI** | Parsing, graph building, task generation, brain repo generation, incremental updates, auto-sync and the MCP server. |
| **Brain repo** | The output: graph data, notes, config and MCP wiring. |
| **MCP server** | Read access to the brain (plus a few write tools for enrichment) for any MCP client. |

---

## 4. Lifecycle

### 4.1 Install

1. The user sends `https://github.com/MurilloY/Neuroplex` to their AI.
2. The AI reads `INSTALL.md` and:
   - uses the CLI through `npx -y neuroplex@latest` (or a global install);
   - installs the skills with `neuroplex install [--scope user|project]` (Claude Code; other assistants read `skills/neuroplex/SKILL.md` directly, see [§10](#10-ai-adapters));
   - confirms with the user before changing any global config.

`neuroplex init [project]` does the skill install and the structural scan in one go. `neuroplex connect --brain <dir> [--scope user|project]` registers the MCP server: `user` runs `claude mcp add --scope user` with absolute paths for this machine, and `project` writes a portable, relative `npx` entry into the project's `.mcp.json` for the whole team. The skills ship inside the npm package (copied from `skills/` at pack time).

### 4.2 Scan (structural)

```
neuroplex scan [project] [--brain <dir>]     # brain defaults to ../<project>-brain
```

- Lists files with `git ls-files` (tracked + untracked, minus ignored); outside git it walks the folder and honors the root `.gitignore`. `scan.include` / `scan.exclude` / `scan.languages` filter the list, and `.d.ts`, minified, vendored and files over 1 MB are always skipped.
- Parses each file with tree-sitter and extracts symbols, imports, calls and heritage (one extractor per language, in `src/scan/extractors/`).
- Resolves imports statically: relative paths, NodeNext `.js` → `.ts`, `index` files, `@/`/`~/` aliases, and Python absolute/relative imports across `src/`-style roots. Anything unresolved becomes an external `package` node.
- Builds module nodes from the directory structure, aggregates `depends_on` between modules, and resolves calls through imports, namespace imports and re-export chains.
- Records the source commit SHA plus content hashes for files, modules and symbols.
- **Rescans keep AI knowledge:** summaries, notes, tags, concepts and flows carry over, and nodes whose hash changed are flagged `stale`.

### 4.3 Enrich (semantic)

```
neuroplex tasks [--limit n] [--phase p]   # pending enrichment tasks as JSON
neuroplex write [task-id] [--file f]      # submit the AI's result (file or stdin)
```

- **Tasks are derived from the graph on every call**: anything without a summary, or whose summary is `stale`, needs work. There is no task state to keep in sync, so enrichment can stop and resume at any time, and a rescan automatically turns changed code back into tasks.
- **Four phases, in order**; `tasks` only returns the earliest phase with work left (`--phase` forces one):
  1. `modules`: summarize each module with its files and key symbols (classes, interfaces, routes, components, exported or frequently called functions). Most depended-on modules come first. Big modules are split into batches (at most 12 files / 60 symbols per task), and modules that only contain submodules come after their children.
  2. `project`: the project summary and an architecture note, built from the module summaries.
  3. `concepts`: 5-15 domain concepts with their member nodes.
  4. `flows`: 3-10 end-to-end flows as ordered symbol steps, seeded with entry points (routes and exported functions nobody calls) and their call trees.
- Each task carries instructions, the target node IDs, graph context (symbols, line ranges, callers, dependencies) and the local `sourcePath`, so the AI reads only the code it needs.
- **Result format** (same for every task, all keys optional):

  ```json
  {
    "summaries": { "<node id>": "..." },
    "notes":     { "<node id>": "markdown" },
    "tags":      { "<node id>": ["..."] },
    "concepts":  [{ "name": "...", "summary": "...", "members": ["<node id or name>"] }],
    "flows":     [{ "name": "...", "summary": "...", "steps": ["<symbol id or name>"] }]
  }
  ```

  Writing marks nodes `stale: false` with `provenance.semantic = ai@<commit>`, writes notes to `notes/{modules,files,symbols,concepts,flows}/…` and links them from the node. Unknown IDs become warnings instead of failing the batch. A result for the `concepts` or `flows` task replaces the previous set.
- The skills drive the loop (fetch tasks → read the code → write results → repeat): `skills/neuroplex` builds a brain from scratch, and `skills/neuroplex-update` refreshes one after code changes.

### 4.4 Build the brain

```
neuroplex build [--brain <dir>] [--git]
```

- Writes the brain layout ([§6](#6-brain-repository)): README and `.gitignore` (only if missing), and `notes/overview.md`. The generated part of the overview sits between `<!-- neuroplex:structure:… -->` markers, so text written around it survives rebuilds.
- With `--git`, initializes the brain as a git repository if needed and commits the changes.
- Generates `.mcp.json` so the brain can be plugged in right away.

### 4.5 Serve

```
neuroplex serve --brain ../my-project-brain
```

Starts the MCP server over stdio. If `sync.autoSync` is `true`, it also starts the auto-sync loop ([§9](#9-auto-sync)).

The server reloads the brain whenever its files change on disk, so a rescan is picked up without restarting. `neuroplex build` writes a portable `.mcp.json` into the brain (`npx -y neuroplex serve --brain .`) and prints a `claude mcp add` command with absolute paths for the current machine.

### 4.6 Update

```
neuroplex update [--git]
```

- Rescans this machine's checkout, uncommitted work included, and rebuilds the brain. The scan needs no LLM, so it parses every file again instead of tracking differences.
- Keeps AI knowledge whose content hash did not change, and marks the rest `stale`, which turns it back into enrichment tasks.
- With `--git`, commits the result to the brain repository.

### 4.7 Compare a change

```
neuroplex diff [base]
```

Reports what a change can affect: the endpoints, code and tests that depend on the functions, classes and routes that changed, and what was removed but is still used. It parses both versions in memory (`src/diff/`), so it needs no brain and writes nothing to the project. The GitHub Action (`action.yml`, `action/`) runs the same report on a pull request and posts it as a comment.

---

## 5. Graph model

### 5.1 Node types

| Type | ID format | Layer | Example |
|---|---|---|---|
| `project` | `project` | structural | the root |
| `module` | `module:<path>` | structural | `module:src/auth` |
| `file` | `file:<path>` | structural | `file:src/auth/login.ts` |
| `symbol` | `symbol:<path>#<name>` | structural | `symbol:src/auth/login.ts#login` |
| `package` | `package:<name>` | structural | `package:react`, `package:@scope/name` |
| `concept` | `concept:<slug>` | semantic | `concept:authentication` |
| `flow` | `flow:<slug>` | semantic | `flow:checkout` |

Symbol kinds: `function`, `class`, `method`, `interface`, `type`, `variable`, `component`, `route`.

### 5.2 Edge types

| Edge | From → To | Layer |
|---|---|---|
| `contains` | project/module/file → module/file/symbol | structural |
| `imports` | file → file / package | structural |
| `calls` | symbol → symbol | structural |
| `extends` / `implements` | symbol → symbol | structural |
| `depends_on` | module → module (aggregated from imports, C# type references and HTTP requests) | structural |
| `requests` | symbol → route symbol (`props.method`, `props.url`): an HTTP call served by that endpoint, possibly in another repository | structural |
| `implements_concept` | module/file/symbol → concept | semantic |
| `step_of` | symbol → flow (`props.order`) | semantic |
| `related_to` | any → any (`props.reason`) | semantic |

### 5.3 Node record (`graph/nodes.jsonl`)

One JSON object per line, sorted by `id`, so git diffs stay small and readable.

```json
{
  "id": "module:src/auth",
  "type": "module",
  "name": "auth",
  "path": "src/auth",
  "summary": "Handles login, sessions and token refresh for the web app.",
  "doc": "Authentication module (from its README or doc comments).",
  "tags": ["security", "core"],
  "hash": "sha256:9f2c…",
  "provenance": { "structural": "scan@a1b2c3d", "semantic": "ai@a1b2c3d" },
  "stale": false,
  "note": "notes/modules/auth.md"
}
```

### 5.4 Edge record (`graph/edges.jsonl`)

```json
{ "from": "file:src/auth/login.ts", "to": "file:src/auth/session.ts", "type": "imports" }
{ "from": "symbol:src/auth/login.ts#login", "to": "flow:sign-in", "type": "step_of", "props": { "order": 1 } }
```

### 5.5 Query index

At serve time the CLI loads the JSONL files into an in-memory graph plus an in-memory full-text index (BM25 per field over names, paths, tags, summaries and kinds, with prefix matching, camelCase splitting, accent folding and light stemming). Nothing is persisted, so there is no native dependency such as SQLite to install: the index is rebuilt in milliseconds whenever the JSONL files or `neuroplex.json` change on disk, and the server reloads them on the next request.

---

## 6. Brain repository

```
my-project-brain/
├── neuroplex.json          # brain config (committed)
├── graph/
│   ├── nodes.jsonl
│   └── edges.jsonl
├── vault/                  # generated Obsidian vault: one linked note per node, colored graph
├── notes/                  # human-readable notes written by the AI (source of the vault's text)
│   ├── overview.md
│   ├── modules/<module>.md
│   ├── concepts/<concept>.md
│   └── flows/<flow>.md
├── .mcp.json               # MCP server registration
├── .neuroplex/             # git-ignored local state
│   ├── local.json          # machine-specific paths
│   ├── cache/              # managed clone of the source repo (for auto-sync)
│   ├── sync.json           # last sync: check, change, error
│   └── sync.lock
├── .gitignore
└── README.md               # auto-generated: what this brain is and how to use it
```

### 6.1 `neuroplex.json`

```json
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

`.neuroplex/local.json` holds machine-specific data, such as the path of the user's local checkout, so the committed config stays portable across machines and teammates.

---

## 7. CLI reference

| Command | Purpose |
|---|---|
| `neuroplex init [project]` | Install the skills and run the structural scan. |
| `neuroplex install [--scope user\|project]` | Install the Claude Code skills. |
| `neuroplex scan [path] [--brain <dir>]` | Structural extraction. |
| `neuroplex tasks [--limit N] [--phase p] [--brief]` | List pending enrichment tasks (JSON). |
| `neuroplex write [task-id] [--file f]` | Submit an enrichment result. |
| `neuroplex build [--brain <dir>] [--git]` | Generate the brain repository. |
| `neuroplex connect [--scope user\|project]` | Register the brain's MCP server in Claude Code. |
| `neuroplex update [--git]` | Rescan from this machine's checkout and rebuild (stale/missing knowledge becomes tasks). |
| `neuroplex sync` | One auto-sync cycle: fetch the tracked branch and update the brain if it moved. |
| `neuroplex serve [--brain <dir>]` | Start the MCP server over stdio (and auto-sync if enabled). |
| `neuroplex serve --http [--host h] [--port p] [--token t] [--allow-write]` | Share the brain with a team over Streamable HTTP at `/mcp` (see [DEPLOY.md](DEPLOY.md)). |
| `neuroplex ask \| overview \| search \| explain \| impact \| path \| neighbors \| source` | Query the brain from the terminal (text, or `--json`). |
| `neuroplex diff [base]` | What your changes can affect. Needs no brain. |
| `neuroplex repo add \| …` | Manage the repositories of a multi-repo brain. |
| `neuroplex login \| logout \| push` | Optional: upload a brain to Neuroplex Cloud. |
| `neuroplex status` | Indexed commit, stale nodes, pending tasks, sync state. |
| `neuroplex config get [key]` / `config set <key> <value>` | Read or change `neuroplex.json`, e.g. `config set sync.autoSync true`. |

---

## 8. MCP server

Transport: **stdio** by default (works with every MCP client), or Streamable HTTP for a shared team brain (§8.4).

**Built for cheap sessions.** An assistant re-reads every earlier tool result on each new turn, so the number of turns and the size of each result decide what a session costs. The server is shaped around that:

- **`ask` answers in one call.** Most questions need several lookups (find the code, see who calls it, what depends on it, read it); `ask` does them all server-side and returns one compact answer of at most ~2.3k tokens.
- **Compact text, not JSON.** Results are plain lines with short handles (`app/crud.py#authenticate`) that every tool accepts back, about a quarter of the size of the equivalent JSON.
- **Few, short tool definitions.** Tool definitions are sent with every request; the enrichment tools are left out unless asked for (`serve --enrich`).

### 8.1 Read tools

| Tool | Returns |
|---|---|
| `ask(question)` | The best first call. The nodes most relevant to the question (identifiers it names first) with summaries, callers, callees, HTTP links and two levels of dependents; the matching flows (with steps) and concepts (with members); and the code of the top two functions. Capped at ~9k characters. |
| `overview()` | Project summary, size, languages, core modules, concepts and flows. |
| `search(query, types?, limit?)` | Ranked nodes matching a full-text query (8 by default). |
| `neighbors(id, edgeTypes?, depth?)` | Connected nodes. |
| `explain(id)` | Node summary, dependencies, dependents and related concepts, in one call. |
| `impact(id, depth?)` | Everything that transitively depends on a symbol, file or module. |
| `path(from, to)` | Shortest dependency or call path between two nodes. |
| `flow(id)` | The ordered steps of a flow. |
| `source(id, start?, end?)` | The code of a file or symbol, with line numbers (at most 400 lines), read from this machine's checkouts or the auto-sync clones. Read-only, confined to the brain's repositories, refuses likely secret files (`.env`, keys), and warns when the file changed since the scan. |
| `status()` | Freshness: indexed commit (one per repository for multi-repo brains), stale nodes, last sync. |

### 8.2 Enrichment tools (only with `serve --enrich`, or `--allow-write` over HTTP)

| Tool | Purpose |
|---|---|
| `pending_tasks(limit?, phase?)` | Same as `neuroplex tasks`, so an AI can refresh stale knowledge mid-session. |
| `submit_task(taskId?, result)` | Same as `neuroplex write`. The only tool that is not read-only. |

### 8.3 Resources

- `neuroplex://overview`: the overview note.
- `neuroplex://notes/{path}`: any note in `notes/`.

### 8.4 Transports

- **stdio** (default): one assistant on the same machine; registered with `neuroplex connect`.
- **Streamable HTTP** (`serve --http`): a shared brain for a team. Details:
  - **Stateless:** a new MCP server and transport for each `POST /mcp`, all sharing one loaded, hot-reloading brain.
  - **Auth:** Bearer token required (constant-time compare). The server refuses to bind a non-loopback host without one; an explicit empty token turns auth off on purpose, with a warning.
  - **Read-only by default:** no enrichment tools unless `--allow-write`.
  - **Health:** `GET /health` returns project and indexed commit, with no auth.
  - **Auto-sync** runs inside the server when enabled.
  - **Docker:** the image and entrypoint live in `docker/`, and the guide is [DEPLOY.md](DEPLOY.md).

### 8.5 Freshness in every response

`ask`, `overview` and `status` show the indexed commit (one per repository for multi-repo brains), and every node with an outdated summary is marked `(stale)`. The AI always knows when to trust the brain and when to double-check the source.

---

## 9. Auto-sync

Auto-sync keeps the brain current without anyone running `neuroplex update` by hand.

### 9.1 Configuration

Configured in the `sync` block of `neuroplex.json`:

| Key | Default | Meaning |
|---|---|---|
| `autoSync` | `false` | Enable the sync loop while `neuroplex serve` is running. |
| `intervalMinutes` | `5` | How often to check the tracked branch for new commits. |
| `autoCommit` | `true` | Commit brain changes after each sync. |
| `autoPush` | `false` | Push the brain repo after committing. |

The tracked branch is `source.branch` (default `main`).

### 9.2 How it works

```
neuroplex serve
   │
   ├─ start MCP server
   └─ if sync.autoSync:
        every intervalMinutes:
          1. git fetch <source.remote> <source.branch>   (in .neuroplex/cache/)
          2. new commits since source.indexedCommit?  no → sleep
          3. acquire .neuroplex/sync.lock
          4. rescan the clone and merge (same as `neuroplex update`)
          5. mark affected semantic data stale + create enrichment tasks
          6. reload the in-memory graph and index (live, no restart)
          7. set source.indexedCommit = new HEAD
          8. autoCommit → commit to brain repo; autoPush → push
          9. release lock
```

### 9.3 Design rules

- **Never touch the user's working tree.** Sync runs against a managed clone in `.neuroplex/cache/`, so it can't interfere with uncommitted work or with whatever branch the user has checked out.
- **Only the tracked branch counts.** The brain reflects what is merged into `main`, not work in progress.
- **The structural layer is updated automatically. The semantic layer is flagged.** Neuroplex never calls an LLM on its own, so after a sync the changed nodes are marked `stale` and get enrichment tasks. The next time an AI uses the brain, `status()` and the `stale` flags tell it what to refresh, and the skill can do so through `pending_tasks` / `submit_task`.
- **Single writer.** `sync.lock` prevents two `serve` processes, or a manual `update`, from syncing at the same time.
- **Fail soft.** Network or auth errors are logged and retried with backoff, and the server keeps serving the last good brain.

### 9.4 Implementation notes

- **The managed clone** is a shallow fetch (`--depth 1`) of `refs/heads/<branch>` only, checked out detached and cleaned (`git clean -fdx`) before each scan. It uses the machine's normal git credentials, so private repositories work.
- **The tracked branch** defaults to the remote's default branch (`refs/remotes/origin/HEAD`, usually `main`) when the brain is created, even if a feature branch is checked out. When the project is a subfolder of its repository, `source.subdir` records where, and sync scans that folder inside the clone.
- **The lock** is `.neuroplex/sync.lock`, created exclusively. A lock older than 30 minutes is treated as left behind by a crash.
- **Sync activity** (last check, last change, last error) is kept in `.neuroplex/sync.json` and shown by `status` and the MCP `status` tool.
- **Backoff:** the loop re-reads the config every cycle, so `intervalMinutes` and turning `autoSync` off take effect without a restart. After an error it waits `interval × 2^failures`, capped at 60 minutes.
- **Updating by hand:** `neuroplex sync` runs a single cycle, and `neuroplex update` rescans this machine's checkout, uncommitted work included, instead of the remote branch.

---

## 10. AI adapters

The core is AI-agnostic. Adapters only decide **where skills and MCP config go**.

| AI | Skills location | MCP config | Installed by the CLI |
|---|---|---|---|
| Claude Code | `.claude/skills/` (project) or `~/.claude/skills/` | `.mcp.json` / `claude mcp add` | yes |
| Cursor | `.cursor/rules/` | `.cursor/mcp.json` | not yet |
| GitHub Copilot | `.github/copilot-instructions.md` | VS Code MCP settings | not yet |
| Codex / others | `AGENTS.md` | per tool | not yet |

`INSTALL.md` is written for the assistant: Claude Code gets the skills installed and the MCP server connected by the CLI; any other assistant follows `skills/neuroplex/SKILL.md` from the repository and wires MCP by hand from the printed command. Dedicated Cursor/Copilot/Codex adapters are future work.

### Symbols for anonymous entry points

Real entry points are often anonymous callbacks, so the TS/JS extractor synthesizes `route` symbols for them, and calls inside the callback are attributed to the route:

- CLI commands: commander `.command('scan').action(fn)` and yargs-style `.command('scan', …, fn)` become `command:scan`.
- MCP servers: `registerTool('x', …, fn)` / `.tool(…)` becomes `tool:x`, and likewise `resource:` and `prompt:`.
- HTTP routes: `app.get('/users', …, fn)` becomes `GET /users`.

In Python, functions decorated with HTTP verbs or `.command` (Flask, FastAPI, Typer, Click) are routes. `calls` edges store the line of the first call (`props.line`), so call trees and flows list callees in source order. Markdown files (`*.md`, `*.mdx`) are file nodes without symbols, so docs such as the README get summaries too.

---

## 11. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Language | **TypeScript** on Node ≥ 20 (22.12+ for development) | Most mature MCP SDK; `npx` works everywhere; tree-sitter runs as WASM with no native build. |
| Parsing | `web-tree-sitter` + language grammars | Fast, robust, many languages, no compilers needed. |
| MCP | `@modelcontextprotocol/sdk` | Official SDK. |
| Storage | JSONL (source of truth) + in-memory graph and BM25 index | Git-friendly data, fast queries, no native dependencies. |
| Git | `git` CLI via `node:child_process` | Reliable and present wherever the source repo lives. |
| CLI | `commander` | Simple, well known. |
| Tests | `vitest` | Fast, TypeScript-native. |

The PyPI package is a placeholder that reserves the name: Neuroplex is distributed through npm, which avoids maintaining two implementations.

### Initial language support

Supported now: TypeScript, JavaScript (including JSX/TSX), Python, C#, Java, Kotlin, Go, Rust, PHP, Ruby, C and C++, plus Markdown files.

**Documentation already in the code** becomes the structural `doc` field. It is rewritten on every scan and kept separate from the AI `summary`. Sources:
- C# XML comments (`<summary>`);
- JSDoc/TSDoc, KDoc, Doxygen and `//` blocks above a declaration;
- Python docstrings, and `#` comments in Python and Ruby;
- for Markdown files: the title, opening paragraph and section headings.

Search indexes the `doc` like a summary, and responses show it when a node has no summary yet, so a freshly scanned brain answers questions by meaning before any enrichment.

**Public C# constants** (`const`, or `static readonly` with a literal) are `variable` symbols whose doc carries the value. This makes catalogs such as permission codes searchable.

C#, Java, PHP, Go and Rust have no file imports, so the assembler resolves them by name (`src/scan/resolve-named.ts`):

- **Imports:** namespaces, packages and modules of the project are recognized by their folder names. Library imports become package nodes, e.g. `Microsoft.EntityFrameworkCore`, `org.springframework.web`, `IlluminateSupport`, `net/http`, `github.com/gin-gonic/gin`, `tokio`.
- **Go and Rust:** package- and module-qualified calls (`store.Find()`, `inventory::count()`) resolve to the files whose folder or file name matches. Go functions in the same folder (one package) resolve too.

The C# rules below apply to all of these languages:
- **Type lookup:** types are found by name across all C# files; ambiguous names are skipped.
- **Typed receivers:** calls on dependency-injected fields, parameters and locals are resolved through their declared type (`objectType`).
- **Interfaces:** a call to an interface method also reaches the implementing classes.
- **References:** a reference to a type in another file counts as an import, which feeds `depends_on`.
- **Namespaces:** `using` directives for non-project namespaces become package nodes.

Kotlin, Ruby, C and C++ say more about where a name comes from, so they use a second resolver (`src/scan/resolve-linked.ts`), which only considers names a file can see:
- **File links** (`src/scan/file-links.ts`): `#include`, `require`/`require_relative` and Kotlin imports resolve to project files. In C and C++ a name is visible only through the (transitive) includes.
- **Kotlin and Java** share packages: each side resolves calls and supertypes to the other's types.
- **Headers** (`src/scan/declarations.ts`): a C or C++ declaration and its definition become one symbol, at the definition. An out-of-line `Store::Get` stays a member of `Store`. Namespaces are not part of symbol names.
- **Macros:** the preprocessor does not run. Macros that would hide a declaration from the grammar (export macros, namespace macros, thread annotations) are replaced by spaces before parsing, so positions do not move.
- **`.h` files** are C++, or C in projects without C++ sources.
- **Ruby:** receivers are typed from `Model.new`, `Model.find` and associations; calls on other variables are left out. Rails routes call their controller action.

### Multi-repo brains and HTTP links

A brain can cover several repositories (`neuroplex repo add <path> --name <name>`):
- **Layout:** `neuroplex.json` gets a `repos` list (name, remote, branch, subdir, indexedCommit), and each repository becomes a top-level folder of the graph (`file:backend/src/…`).
- **Converting:** adding a repository to a single-repo brain turns its project into the first repository and prefixes every node ID, so AI knowledge is kept.
- **Updating:** `scan`/`update` rescan every repository from this machine's checkouts (`.neuroplex/local.json` → `repoPaths`), and auto-sync keeps one managed clone per repository.

Extractors report HTTP endpoints (`http` on route symbols) and outgoing client requests. The assembler links them with `requests` edges (client symbol → route symbol), across repositories:
- **Normalizing:** parameters become wildcards, hosts and query strings are dropped, and leading base-URL placeholders are dropped too.
- **Base URLs:** a request may omit a prefix of the route (a client `baseURL` such as `/api`).
- **Ambiguity:** a request placeholder only matches a route parameter, and more than three equally good matches are skipped.
- **Downstream:** `requests` edges feed `depends_on` (`props.requests`), `impact` and `path`, so changing a backend endpoint shows the frontend code that calls it. Grammars come pre-built from `@vscode/tree-sitter-wasm`, which ships the runtime plus Java, C#, Go, Rust, PHP, Ruby, C++ and more. Kotlin is not in it: its grammar comes from `@binclusive/tree-sitter-kotlin-wasm` (MIT), pinned to an exact version, and a test checks that the file is the one published by the grammar project. Adding a language means writing one extractor in `src/scan/extractors/` against the contract in `src/scan/types.ts`.

---

## 12. Repository layout

```
Neuroplex/
├── INSTALL.md                 # instructions for AI assistants
├── README.md
├── action.yml, action/        # GitHub Action: comments the impact of a pull request
├── benchmarks/                # questions, harness and raw results
├── docker/                    # image for a shared brain
├── docs/
│   ├── ARCHITECTURE.md
│   └── DEPLOY.md
├── docs-site/                 # docs.neuroplex.dev
├── schema/
│   └── neuroplex.schema.json  # JSON schema for neuroplex.json
├── skills/
│   ├── neuroplex/             # main skill: scan → enrich → build
│   └── neuroplex-update/      # refresh stale knowledge
├── packages/
│   ├── npm/                   # the TypeScript core + CLI + MCP server
│   │   └── src/
│   │       ├── cli/
│   │       ├── scan/          # tree-sitter extraction per language
│   │       ├── graph/         # model and JSONL I/O
│   │       ├── enrich/        # task generation and ingestion
│   │       ├── query/         # search, ask, impact and paths
│   │       ├── brain/         # brain repo generation
│   │       ├── config/        # neuroplex.json
│   │       ├── diff/          # impact of a change
│   │       ├── install/       # Claude Code skills and registration
│   │       ├── sync/          # auto-sync loop
│   │       ├── cloud/         # optional Neuroplex Cloud client
│   │       └── mcp/           # MCP server and tools
│   └── python/                # placeholder that reserves the PyPI name
└── examples/
    └── full-stack-fastapi-template-brain/
```

---

## 13. Status and open questions

What has shipped is listed in the [README](../README.md#roadmap) and the [changelog](https://docs.neuroplex.dev/project/changelog/). Still open:

- **Large monorepos:** should enrichment be scoped per package?
- **Team usage:** with `autoPush`, several teammates could each run `serve` with auto-sync. Should one machine (or a CI job) be the designated syncer?
- **Privacy:** should the brain support redaction rules for sensitive paths or comments?
