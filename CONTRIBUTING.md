# Contributing to Neuroplex

Thanks for your interest. Issues and pull requests are both welcome.

## Before you start

- **Bugs and ideas:** open an issue first. A short report with the command you ran, what you expected and what happened is enough.
- **Large changes:** a new language, a new MCP tool or a change to the brain format should start as an issue. That way we can agree on the approach before you spend time on it.
- **Small fixes:** typos, docs and clear bugs can go straight to a pull request.

## Setup

You need Node 20 or newer. The code lives in [packages/npm](packages/npm).

```sh
cd packages/npm
npm ci
npm run check   # typecheck, tests, build
```

CI runs `npm run check` on Linux and Windows with Node 22 and 24. A pull request needs it to pass.

To try your build on a real project:

```sh
npm run build
node dist/cli/index.js scan <path-to-a-repo>
```

## Where things are

| Folder | What it holds |
|---|---|
| `packages/npm/src/scan` | Discovery, parsing and the per-language extractors (`scan/extractors`) |
| `packages/npm/src/graph` | The graph model and storage |
| `packages/npm/src/query` | Search, `ask`, impact and paths |
| `packages/npm/src/mcp` | The MCP server and its tools |
| `packages/npm/src/enrich` | AI enrichment tasks (summaries, concepts, flows) |
| `packages/npm/test` | Vitest tests, one file per area |
| `benchmarks` | The benchmark harness and published results |
| `docs` | Architecture notes and the docs site |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the design.

## Pull requests

- Keep each pull request to one change, and add or update tests for it.
- Explain what changed and why in the description.
- If a change affects answer quality or speed, say how you measured it. The [benchmarks](benchmarks/README.md) harness can be used for that.
- **CLA:** the first time you open a pull request, a bot asks you to sign the [Contributor License Agreement](CLA.md) with a one-line comment. You keep the copyright to your work.

## Benchmarks

Benchmark results are pre-registered: the plan, the questions and the gold facts are committed before any run. Changes to a published plan or results file go in its "Changes made during the run" section rather than editing the numbers.

## Security

Please do not report vulnerabilities in public issues. See [SECURITY.md](SECURITY.md).
