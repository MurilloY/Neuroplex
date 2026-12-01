<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/neuroplex-logo-dark.svg">
    <img src="docs/assets/brand/neuroplex-logo-light.svg" alt="Neuroplex" width="360">
  </picture>
</p>

> **A plug-and-play brain for your AI.** Turn any codebase into a living knowledge graph, served to your AI through a built-in MCP server. Free and open source.

> [!WARNING]
> **Work in progress.** Neuroplex is in early development and not usable yet. Star or watch the repo to follow along.

---

## The problem

AI coding assistants start every session knowing almost nothing about your project. They re-read the same files, guess at architecture, miss how modules connect, and burn context (and tokens) rediscovering things they "knew" yesterday.

## The idea

Neuroplex gives your AI a **persistent, structured memory of your project**: a separate *brain repository* that maps how your code fits together, and an **MCP server** that lets any compatible AI query it.

```
┌──────────────────┐     /neuroplex      ┌──────────────────────┐     MCP     ┌──────────────┐
│   your-project   │ ──────────────────▶ │  your-project-brain  │ ◀─────────▶ │    Your AI   │
│   (source code)  │   AI reads & maps   │  graph + MCP server  │   queries   │ Claude, etc. │
└──────────────────┘                     └──────────────────────┘             └──────────────┘
```

## See it in action

<p align="center">
  <img src="docs/assets/neuroplex-demo.svg" alt="neuroplex impact validateToken lights up every function that depends on it in the knowledge graph" width="100%">
</p>

*Ask "what breaks if I change `validateToken`?" and the brain answers from the graph, with no need to reread the codebase.*

## How it will work

1. **Hand it to your AI.** Send this repository's link to the AI assistant you already use (Claude Code, Cursor, Copilot, Codex…).
2. **It sets itself up.** The AI installs the dependencies and the Neuroplex skills. No manual configuration.
3. **Run the main skill.** The AI reads your entire project and builds a knowledge graph of files, modules, symbols, dependencies, data flows and the *why* behind them.
4. **Get a brain repo.** The graph lands in its own repository (e.g. `your-project-brain`), versioned separately from your code.
5. **Plug in the MCP server.** The brain ships with an MCP server, so any MCP-compatible AI can ask it questions such as *"where is auth handled?"* or *"what breaks if I change this function?"* instead of reading everything from scratch.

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
- [x] MCP server for querying the graph (`overview`, `search`, `explain`, `impact`, `path`, `neighbors`, `flow`, `status`)
- [ ] One-link installation flow for AI assistants
- [ ] Incremental updates when the source project changes
- [ ] Auto-sync: keep the brain current with `main` while the MCP server runs
- [ ] Multi-language support

## Packages

| Registry | Package |
|---|---|
| npm | [`neuroplex`](https://www.npmjs.com/package/neuroplex) |
| PyPI | [`neuroplex`](https://pypi.org/project/neuroplex/) |

Both are placeholders for now and will ship with the first usable release.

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
