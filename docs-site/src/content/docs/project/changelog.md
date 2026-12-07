---
title: Changelog
description: What changed in each Neuroplex release.
---

Releases are published on [npm](https://www.npmjs.com/package/neuroplex) and [GitHub](https://github.com/MurilloY/Neuroplex/releases). Upgrade with `npm install -g neuroplex@latest`.

## 0.8.1 · December 7, 2026

- **First release under Apache 2.0 on npm.** Versions up to 0.8.0 were published under MIT.
- **A real npm README:** what Neuroplex does, how to start, terminal examples and the benchmark headline.

## 0.8.0 · December 2, 2026

**Answer in one call with `ask`.** On the FastAPI benchmark, brain + guidance against 0.7.0: 31% fewer tool turns, 22% lower cost, 100% answer quality.

- **`ask` tool** (and `neuroplex ask`): the relevant code with summaries, callers and callees, HTTP links, dependents, members, matching flows and concepts, plus the key code, in one capped response.
- **Compact responses:** MCP tools return compact text with reusable handles (`path#Symbol`) instead of JSON.
- **Guidance:** the server instructions, the `CLAUDE.md` block and the skill now say to start with `ask`.
- **Changed:** enrichment tools are only offered with `serve --enrich`, or `--allow-write` over HTTP. `get_node` is removed; `explain` covers it.

## 0.7.0

- **FastAPI showcase brain** in [`examples/`](https://github.com/MurilloY/Neuroplex/tree/main/examples): 617 summaries, 13 concepts and 10 end-to-end flows.
- **Benchmark suite:** questions with gold facts, run with and without the brain.
- **Fixes it revealed:** requests in generated OpenAPI clients, routes declared without their mount prefix, `@/` aliases in monorepos.

## 0.6.0

- **Java, Go, Rust and PHP**, with their main web frameworks and HTTP clients (Spring, JAX-RS, gin, echo, chi, fiber, actix, Rocket, axum, Laravel, Symfony…).
- **Name-based resolution** for every namespace or package language: typed receivers, interface and trait implementations.

## 0.5.0

- **`source` tool:** read the code of any file or symbol from the brain's copy of the repositories.
- **Code docs indexed:** doc comments, docstrings and Markdown are searchable before any AI work.

## 0.4.0

- **Multi-repo brains:** `neuroplex repo add|list|remove`. One brain for frontend and backend.
- **HTTP across repositories:** frontend calls are linked to the backend routes that serve them, so `impact` crosses repositories.
- **C#** with ASP.NET controllers and minimal APIs.

## 0.3.0

- **Obsidian vault** written by every build.
- **Shared brain:** `neuroplex serve --http` with a token, read-only by default, and a Docker image.
- **Terminal queries:** `overview`, `search`, `explain`, `impact`, `path` and `neighbors` from the CLI.

## 0.2.0

- **Auto-sync:** a running server follows the tracked branch, rescans and rebuilds, and flags stale AI knowledge.
- **`neuroplex update`, `sync` and `config`.**

## 0.1.0

- **AI enrichment:** `neuroplex tasks` and `write`, and the `/neuroplex` and `/neuroplex-update` skills.
- **Plug-and-play install:** [INSTALL.md](https://github.com/MurilloY/Neuroplex/blob/main/INSTALL.md), `neuroplex init`, `install` and `connect`.
- **MCP server** and the structural scan.
