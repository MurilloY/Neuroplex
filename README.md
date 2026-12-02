<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/neuroplex-logo-dark.svg">
    <img src="docs/assets/brand/neuroplex-logo-light.svg" alt="Neuroplex" width="360">
  </picture>
</p>

> **A plug-and-play brain for your AI.** Turn any codebase into a living knowledge graph, served to your AI through a built-in MCP server. Free and open source.

> [!WARNING]
> **Early preview.** Neuroplex works end to end but is young: expect rough edges. Until `neuroplex@0.1.0` is on npm, run it from source (see [Development](#development)).

---

## The problem

AI coding assistants start every session knowing almost nothing about your project. They re-read the same files, guess at architecture, miss how modules connect, and burn context (and tokens) rediscovering things they "knew" yesterday.

## The idea

Neuroplex gives your AI a **persistent, structured memory of your project**: a separate *brain repository* that maps how your code fits together, and an **MCP server** that lets any compatible AI query it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/neuroplex-idea-dark.svg">
    <img src="docs/assets/neuroplex-idea-light.svg" alt="Your AI runs /neuroplex to read and map your project into a separate brain repository (knowledge graph + MCP server), then asks it questions over MCP instead of rereading the code" width="100%">
  </picture>
</p>

## See it in action

<p align="center">
  <img src="docs/assets/neuroplex-demo.svg" alt="neuroplex impact validateToken lights up every function that depends on it in the knowledge graph" width="100%">
</p>

*Ask "what breaks if I change `validateToken`?" and the brain answers from the graph, with no need to reread the codebase.*

## Quick start

Open your project in your AI assistant (Claude Code, Cursor, Copilot, Codex…) and send it:

```text
Give this project a Neuroplex brain: https://github.com/MurilloY/Neuroplex (follow INSTALL.md)
```

That's it. The AI follows [INSTALL.md](INSTALL.md):

1. **Sets itself up:** installs the `/neuroplex` skills (it asks first).
2. **Scans your project:** files, modules, symbols, imports, calls, CLI commands, HTTP routes and MCP tools, parsed locally with tree-sitter.
3. **Reads and understands it:** the AI writes summaries, domain concepts and end-to-end flows into the graph.
4. **Saves a brain repo:** everything lands in `your-project-brain/`, versioned separately from your code.
5. **Plugs it in over MCP:** from then on, any session can ask *"where is auth handled?"* or *"what breaks if I change this function?"* instead of rereading everything.

Prefer the terminal? Run `npx neuroplex init` in your project, then `/neuroplex` in Claude Code.

## Explore your brain

- **In Obsidian:** every build writes an Obsidian vault to `your-project-brain/vault/`. Use *Open folder as vault* and turn on the graph view: modules, files, symbols, concepts and flows are linked notes, colored by type.
- **From the terminal:** the same questions your AI asks, answered from the graph:

  ```bash
  npx neuroplex ask "how does login work" --brain ../your-project-brain   # what your AI calls first
  npx neuroplex overview --brain ../your-project-brain
  npx neuroplex search "authentication" --brain ../your-project-brain
  npx neuroplex explain src/auth/login.ts --brain ../your-project-brain
  npx neuroplex impact validateToken --brain ../your-project-brain
  npx neuroplex path handleLogin Session --brain ../your-project-brain
  npx neuroplex source TicketService.getById --brain ../your-project-brain   # the code, from any repo of the brain
  ```

## One brain for the whole system

Real systems live in several repositories. Put them all in one brain:

```bash
npx neuroplex repo add ../shop-backend  --name backend  --brain ../shop-brain
npx neuroplex repo add ../shop-frontend --name frontend --brain ../shop-brain
npx neuroplex scan --brain ../shop-brain
```

Neuroplex links the frontend's HTTP calls to the backend routes that serve them, across repositories. For example, `http.get(`/orders/${id}`)` in a React service is linked to `[HttpGet("{id}")]` in an ASP.NET controller. `impact` on a backend endpoint then lists the frontend code that breaks.

**Languages:** TypeScript/JavaScript, Python, C#, Java, Go, Rust and PHP, plus Markdown docs.

**HTTP routes** are recognized for ASP.NET (controllers and minimal APIs), Spring and JAX-RS, Express and NestJS, Flask and FastAPI, gin, echo, chi, fiber and net/http, actix, Rocket and axum, and Laravel and Symfony.

**Client calls** are recognized for fetch, axios and similar clients, `HttpClient` (C#), RestTemplate, WebClient and `HttpRequest` (Java), net/http and resty (Go), reqwest (Rust), Laravel `Http` and Guzzle (PHP), and requests/httpx (Python).

## Benchmark

We built a brain of [fastapi/full-stack-fastapi-template](examples/full-stack-fastapi-template-brain) and had Claude Code answer 8 questions about it, 16 runs per mode ([full results](benchmarks/fastapi/RESULTS.md)):

| | Without brain | Brain + guidance |
|---|---|---|
| Answer quality (gold facts found) | 94% | **100%** |
| "What breaks in the frontend if I change this endpoint?" | 50% | **100%** |
| Time to answer | 14.8 s | **12.1 s** (-18%) |
| Tool turns | 4.5 | **3.6** (-21%) |
| Cost per question | $0.063 | **$0.056** (-10%) |
| Input tokens (incl. cache) | 115k | 127k (+11%) |

What we learned:
- **Accuracy is the gain.** Cross-stack and impact questions improve the most, because the graph links frontend calls to backend routes that grep can't connect.
- **One call is usually enough.** The `ask` tool returns the relevant code, its callers and dependents, the matching flows and the key code at once, so Claude answers in about 3 turns. Since 0.7.0 that cut turns by 31% and cost by 22%.
- **Guidance matters.** With the MCP server merely available, Claude often ignored it, so `neuroplex connect` adds a short "start with `ask`" note to `CLAUDE.md`.
- **Tokens are not saved on a project this size** (about 135 files): every turn re-reads Claude Code's own ~35k-token context, and loading an MCP tool costs one extra turn. The fewer turns still make answers faster and cheaper. Larger codebases, where grep needs many more turns, are next to measure.

## Share it with your team

Run one brain for everyone, on a VM or in Docker, and let each teammate's AI connect to it over HTTP:

```bash
NEUROPLEX_TOKEN=<secret> npx neuroplex serve --http --host 0.0.0.0 --brain ../your-project-brain
claude mcp add --transport http your-project https://brain.your-company.com/mcp --header "Authorization: Bearer <secret>"
```

It is read-only by default, requires a token, and can follow `main` with auto-sync. See [docs/DEPLOY.md](docs/DEPLOY.md) for Docker, docker-compose, HTTPS and security.

## Principles

- **Free and open source.** No paid tier, no account, no lock-in.
- **Plug-and-play.** If your AI can follow a link, it can install Neuroplex.
- **AI-agnostic.** Works with any assistant that supports MCP.
- **Your code stays yours.** Everything runs locally. Nothing is sent anywhere you didn't choose.
- **Separate brain.** The graph lives in its own repo, so it never clutters your codebase and can be shared with your team.

## Roadmap

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

- [x] Graph schema (nodes, edges, metadata)
- [x] Structural scan: TypeScript, JavaScript and Python into a knowledge graph
- [x] Brain repository generator (`scan`, `build`, `status`)
- [x] Main skill: AI enrichment (summaries, concepts, flows) via `neuroplex tasks` / `write` and [`skills/neuroplex`](skills/neuroplex/SKILL.md)
- [x] MCP server for querying the graph (`ask`, `overview`, `search`, `explain`, `impact`, `path`, `neighbors`, `flow`, `source`, `status`), with compact answers built to keep sessions cheap
- [x] One-link installation flow for AI assistants ([INSTALL.md](INSTALL.md), `neuroplex init` / `install` / `connect`)
- [x] Incremental updates when the source project changes (`neuroplex update`, `/neuroplex-update`; AI knowledge on changed code is flagged stale)
- [x] Auto-sync: keep the brain current with `main` while the MCP server runs (`neuroplex config set sync.autoSync true`)
- [x] Obsidian vault generated with every build
- [x] Terminal queries (`ask`, `overview`, `search`, `explain`, `impact`, `path`, `neighbors`, `source`)
- [x] Shared team brain over HTTP, with Docker (`serve --http`, [docs/DEPLOY.md](docs/DEPLOY.md))
- [x] One brain for several repositories (`neuroplex repo add`), with HTTP calls linked to the routes that serve them
- [x] C# / ASP.NET (controllers, minimal APIs, dependency-injected services, public constants)
- [x] Searchable before any AI work: doc comments, docstrings and Markdown intros are indexed
- [x] `source` tool: read code from any repository of the brain, even ones not open in your workspace
- [x] Java (Spring, JAX-RS), Go (net/http, gin, echo, chi, fiber), Rust (actix, Rocket, axum) and PHP (Laravel, Symfony)
- [ ] More languages (Kotlin, Ruby, C++…)

## Packages

| Registry | Package |
|---|---|
| npm | [`neuroplex`](https://www.npmjs.com/package/neuroplex) |
| PyPI | [`neuroplex`](https://pypi.org/project/neuroplex/) |

The npm package is the CLI and MCP server (it also ships the skills). The PyPI package is a placeholder for a future Python wrapper.

## Development

The core lives in [`packages/npm`](packages/npm) (TypeScript, Node 22.12+ for development).

```bash
cd packages/npm
npm install
npm run check    # typecheck + tests + build
npm run schema   # regenerate schema/neuroplex.schema.json after changing the config schema
```

Try the structural scan on any project (the brain goes to `../<project>-brain` by default):

```bash
node dist/cli/index.js scan /path/to/project
node dist/cli/index.js build --brain /path/to/project-brain --git
node dist/cli/index.js status --brain /path/to/project-brain
node dist/cli/index.js serve --brain /path/to/project-brain   # MCP server over stdio
```

`build` prints a `claude mcp add …` command that plugs the brain into Claude Code on your machine.

## Contributing

Neuroplex isn't ready for contributions yet, but ideas and feedback are welcome. Open an issue once the repository is public.

## License

[MIT](LICENSE) © Murillo Yamamoto
