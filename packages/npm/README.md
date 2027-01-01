# Neuroplex

> **A plug-and-play brain for your AI.** Turn any codebase into a living knowledge graph, served to your AI through a built-in MCP server. Free and open source.

AI coding assistants start every session knowing almost nothing about your project. Neuroplex gives them a persistent, structured memory of it: a separate *brain repository* that maps how your code fits together, and an MCP server that Claude Code, Cursor, Copilot, Codex and any other MCP client can ask instead of rereading the code.

**Website:** [neuroplex.dev](https://neuroplex.dev) · **Docs:** [docs.neuroplex.dev](https://docs.neuroplex.dev) · **Source:** [GitHub](https://github.com/MurilloY/Neuroplex)

## Get started

Requires **Node.js 20+**. Everything runs on your machine.

```bash
npm install -g neuroplex
neuroplex init    # installs the /neuroplex skills and scans the project into ../your-project-brain
```

Then run **`/neuroplex`** in Claude Code: it adds the AI knowledge, builds the brain and connects it over MCP. Using another assistant? Have it follow the [Neuroplex skill](https://github.com/MurilloY/Neuroplex/blob/main/skills/neuroplex/SKILL.md).

Or let your AI do all of it. Open your project in your assistant and send:

```text
Give this project a Neuroplex brain: https://github.com/MurilloY/Neuroplex (follow INSTALL.md)
```

Every command also works without installing, through `npx neuroplex …`.

## What it does

- **Maps your code:** files, modules, symbols, imports, calls, HTTP routes, CLI commands and MCP tools, parsed locally with tree-sitter.
- **Understands it:** your AI writes summaries, domain concepts and end-to-end flows into the graph, so the *why* survives between sessions.
- **Serves it over MCP:** `ask`, `overview`, `search`, `explain`, `impact`, `path`, `neighbors`, `flow`, `source` and `status`, with compact answers that keep sessions cheap.
- **Links your repos:** a frontend HTTP call is linked to the backend route that serves it, so `impact` crosses repositories.
- **Reviews pull requests:** `neuroplex diff main` shows which endpoints, code and tests a change can affect, in the terminal or [as a comment on the pull request](https://docs.neuroplex.dev/guides/pull-requests/). No AI, no brain needed.
- **Stays fresh:** `neuroplex update` refreshes what changed, and auto-sync follows `main` while the server runs.
- **Opens in Obsidian:** every build writes an Obsidian vault with a colored graph view.
- **Scales to your team:** serve one brain over HTTP with a token, on a VM or in Docker.

**Languages:** TypeScript/JavaScript, Python, C#, Java, Kotlin, Go, Rust, PHP, Ruby and C/C++, plus Markdown docs. HTTP routes and client calls are recognized for the major frameworks of each.

## Ask it from the terminal

```bash
neuroplex ask "how does login work" --brain ../your-project-brain
neuroplex impact validateToken --brain ../your-project-brain
neuroplex path handleLogin Session --brain ../your-project-brain
```

On our benchmark of a full-stack FastAPI app, Claude Code with a brain found 100% of the expected facts (94% without), answered cross-stack impact questions correctly every time (50% without), and was 18% faster. [Full results](https://github.com/MurilloY/Neuroplex/blob/main/benchmarks/fastapi/RESULTS.md).

## Learn more

- [Quickstart](https://docs.neuroplex.dev/start/quickstart/)
- [Connect Cursor, VS Code or Codex](https://docs.neuroplex.dev/start/connect/)
- [MCP tools reference](https://docs.neuroplex.dev/reference/mcp-tools/)
- [Share a brain with your team](https://github.com/MurilloY/Neuroplex/blob/main/docs/DEPLOY.md)
- [Report a bug or ask a question](https://github.com/MurilloY/Neuroplex/issues)

## License

[Apache 2.0](https://github.com/MurilloY/Neuroplex/blob/main/LICENSE) © Murillo Yamamoto. Versions up to 0.8.0 were published under the MIT license. "Neuroplex" is a trademark of Murillo Yamamoto; see [TRADEMARKS.md](https://github.com/MurilloY/Neuroplex/blob/main/TRADEMARKS.md).
