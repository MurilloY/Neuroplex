---
name: neuroplex
description: Build a Neuroplex brain for the current project - a knowledge graph of its modules, files, symbols, concepts and flows, saved in a separate "<project>-brain" folder and served to AI assistants over MCP. Use when the user asks to map, index, or "build a brain" for a codebase, or runs /neuroplex.
---

# Neuroplex: build the project's brain

You are building a **brain** for the project in the current working directory: a knowledge graph that future AI sessions can query through MCP instead of re-reading the code. The `neuroplex` CLI does the mechanical work (parsing, graph, files). **You** add the understanding: summaries, concepts and flows.

Work through the steps in order. Keep the user informed with one short line per step.

## 0. Set up the CLI

Use the first that works and call it `$NP` below:

1. `neuroplex --version` (installed globally)
2. `npx -y neuroplex@latest --version`

The version must be **0.1.0 or newer**. If it is `0.0.1` (the placeholder), stop and tell the user Neuroplex isn't published yet and they should install it from the repository (`packages/npm`: `npm install && npm run build && npm link`).

## 1. Decide where the brain goes

Default: a sibling folder named `<project-folder>-brain` (for example `../shop-brain`). If the user named a location, use it. If the folder already contains a `neuroplex.json`, this is an update: keep going, existing knowledge is preserved.

**Several repositories (backend + frontend + …)?** If the system the user cares about spans several repositories, or this folder holds mostly docs while the code lives elsewhere, offer a **multi-repo brain** so HTTP calls between them are linked. Ask which repositories to include and where they are checked out, then replace step 2 with:

```bash
$NP repo add <path-to-backend>  --name backend  --brain <brain>
$NP repo add <path-to-frontend> --name frontend --brain <brain>
$NP scan --brain <brain>
```

Every other step stays the same.

## 2. Structural scan

```bash
$NP scan . --brain <brain>
```

This parses the code and writes the graph. Report the one-line summary it prints (files, nodes, edges). If it says the project has uncommitted changes, mention that they are included.

## 3. Enrichment loop

Repeat until `phase` is `null`:

```bash
$NP tasks --brain <brain> --limit 3
```

The output is compact JSON: `phase`, `tasks`, `pending` (counts per phase), `sourcePath` (where the code lives), `resultFormat` and `writeIn` (the language to write in). (`--brief` prints just the task list if you want an overview first.) For **each task**:

1. Read `instructions`, `targets` and `context`.
2. **Read the actual source files** listed in the context (paths are relative to `sourcePath`). Never write summaries from names alone.
3. Write the result JSON to a temporary file outside both the project and the brain, **always with your file-writing tool**: shell heredocs and `echo` break on apostrophes and quotes, especially on Windows. Then submit it:

   ```bash
   $NP write <task-id> --brain <brain> --file <tmp>/result.json
   ```

4. Check the report: fix any `warnings` (usually a mistyped node ID) and cover anything listed in `missing` with another `write`.

**Fetch again after each batch** (`--limit 3`), don't fetch everything up front: tasks change as you work. For example, a parent module's task only appears once its submodules are summarized.

Phases run in order: **modules → project → concepts → flows**. A big module is split into parts (`module:src/x@1`, `@2`…), and the module itself is summarized in the last part.

### Writing good knowledge

- **Every ID must be copied exactly** from the task (`symbol:src/auth/login.ts#login`, `module:src/auth`, `file:src/a.ts`).
- **Summaries** explain *what it does and why it exists*, plus anything non-obvious: side effects, important constraints, surprising behavior. Don't restate the name ("`parseConfig` parses the config" is useless). Length: symbols and files 1-2 sentences; modules 2-4 sentences; project 3-6 sentences. Write in the language given by `writeIn`: by default the project's own language (a Portuguese codebase gets Portuguese summaries). If the user asks for another language, set it once with `$NP config set enrich.language "English" --brain <brain>`.
- **Notes** (markdown) are for modules and the project: responsibilities, how the parts fit together, key decisions, gotchas. Aim for 5-20 lines; skip boilerplate headings.
- **Tags**: optional, a few lowercase words that help search (`auth`, `persistence`, `cli`).
- **Concepts**: 5-15 *domain* ideas (what the software is about), not technical layers like "utils" or "tests". Members implement each concept, most important first, at most 15; they can be IDs, paths or unique symbol names.
- **Flows**: 3-10 end-to-end journeys (a user action, a request, a command). Steps are **symbols in execution order**, ideally starting at the trigger: CLI commands (`command:scan`), HTTP routes (`GET /users`) and MCP tools (`tool:search`) are symbols too. The suggested entry points and call trees are hints: callees appear in source order and calls on local variables are missing, so read the code to confirm. Don't invent steps that aren't in the graph.
- Stale nodes (`"stale": true`) have an outdated summary: compare it to the current code and rewrite it.

### Large projects

Each task is sized to fit in context, but a big project can have hundreds. After the first ~20 module tasks, tell the user how many remain (`pending`) and ask whether to continue, stop here (the brain is already useful), or skip ahead with `$NP tasks --brain <brain> --phase project`, and then `concepts` and `flows`.

## 4. Build the brain repository

```bash
$NP build --brain <brain> --git
```

This writes the README, the overview note and `.mcp.json`, and commits everything in the brain folder (its own git repository, separate from the project).

## 5. Plug it in

Registering the MCP server changes the user's Claude Code configuration, so **ask first** and offer the two options:

- **Just me, every project** (default): `$NP connect --brain <brain>` (runs `claude mcp add --scope user`).
- **Everyone working on this project**: `$NP connect --brain <brain> --scope project` adds the server to the project's `.mcp.json`, which they can commit.

`--dry-run` shows what would happen without changing anything. If the `claude` CLI is not available (another assistant), show the printed command and the `.mcp.json` snippet instead. Once connected, any **new** session can call `ask` (one call that usually answers a question), plus `explain`, `impact`, `path` and `source`, on this project.

`connect` also adds a short "use the brain first" note to the project's `CLAUDE.md`, in a block marked `<!-- neuroplex:start -->`. Benchmarks show assistants often ignore an available MCP server and grep anyway; this note is what makes them use the brain. Mention it to the user. `--no-guidance` skips it, and other assistants can copy the same note into their own instructions file (`AGENTS.md`, `.cursor/rules`).

## 6. Wrap up

Tell the user in a few lines:

- where the brain is and what it contains: `$NP status --brain <brain>`;
- that they can **see it in Obsidian**: open `<brain>/vault` as a vault and use the graph view;
- that they can query it from the terminal too: `$NP ask "how does login work"`, `$NP explain …`, `$NP impact …` (with `--brain <brain>`);
- that the whole team can share one brain over HTTP (`$NP serve --http`, see docs/DEPLOY.md in the Neuroplex repository);
- how to refresh it after code changes: run `/neuroplex-update`, or `$NP update` followed by the enrichment loop for stale nodes;
- that **auto-sync** can keep it current with `main` automatically while the MCP server runs (`$NP config set sync.autoSync true --brain <brain>`, off by default). Offer it, but don't turn it on without a yes;
- that pushing the brain to its own remote lets teammates use it too.
