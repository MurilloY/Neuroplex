---
title: Changelog
description: What changed in each Neuroplex release.
---

Releases are published on [npm](https://www.npmjs.com/package/neuroplex) and [GitHub](https://github.com/MurilloY/Neuroplex/releases). Upgrade with `npm install -g neuroplex@latest`.

## 0.12.0 · January 2027

- **Impact on every pull request:** a GitHub Action comments which endpoints, code and tests a change can affect, and what was removed but is still used. No AI, no keys. [Guide](/guides/pull-requests/)
- **`neuroplex diff`:** the same report in the terminal, before you commit. It needs no brain.
- **FastAPI dependencies:** `Depends(f)` and `Security(f)` now link the function or route to `f`, in parameters, in `dependencies=[...]` of a route or router, and through aliases such as `SessionDep = Annotated[Session, Depends(get_db)]`. Before, `impact get_db` could answer that nothing depends on it. Run `neuroplex update` to add these links to an existing brain.

## 0.11.0 · January 2027

**Kotlin, Ruby, C and C++.** See [supported languages](/reference/languages/) for what each one covers.

- **Kotlin:** Spring, JAX-RS and Ktor routes, and the usual HTTP clients. Calls and inheritance work across Kotlin and Java.
- **Ruby:** Rails routes linked to their controller actions, Sinatra and Grape.
- **C and C++:** includes, and a header's declaration joined with its definition. Crow, Drogon and cpp-httplib routes.
- **Large brains use much less memory:** a 42 MB brain that needed about 300 MB to load now needs about 70 MB. Answers do not change.
- **`neuroplex/serve`:** `brainFromStream` and `readBundle` load a brain while it is being downloaded.
- **Clearer error:** commands run on a folder with no brain say how to create one.

Brains from earlier versions keep working. Run `neuroplex update` to pick up files in the new languages.

## 0.10.0 · December 27, 2026

**Neuroplex Cloud, in beta.** Push a brain once and every teammate's AI connects to it, without running a server. The CLI stays free and local; the Cloud is optional. [Guide](/team/cloud/) · [Start free](https://neuroplex.dev/app/)

- **`neuroplex login` and `logout`:** sign in with GitHub by confirming a code in the browser.
- **`neuroplex push`:** uploads the graph and notes. Your code is sent only with `--with-source`; `--dry-run` shows what would be uploaded.
- **`neuroplex connect --cloud owner/brain`:** connects Claude Code to a hosted brain with your own key. `--print` gives the configuration for other MCP clients.
- **`neuroplex/serve`:** a small entry point for programs that serve a brain held in memory.

## 0.9.1 · December 26, 2026

**C# minimal APIs: full route paths and handler links.**

- **Group prefixes across methods and files:** routes registered in an extension method (`static void MapOrders(this IEndpointRouteBuilder app)`) take the prefix of the group they are mounted on elsewhere. `app.MapGroup("/api").MapOrders()` turns `GET /orders` into `GET /api/orders`. Nested groups chain; a method mounted under two prefixes keeps its relative paths.
- **Groups survive configuration calls:** `var api = app.MapGroup("/api").RequireAuthorization()` (and `WithTags`, `WithOpenApi`, ...) keeps `/api`.
- **Method-group handlers:** `MapDelete("/orders/{id}", Handlers.Delete)` and `MapPost("", Create)` now link the route to the handler, so `impact` and flows reach it.

## 0.9.0 · December 10, 2026

**`ask` works with AI-enriched brains.** With an enriched brain, `ask` used to fill its answer with summaries and flows and cut the code. On the harder ERPNext questions the enriched brain now ties the structural scan on coverage, with about 10% fewer tool turns and lower cost ([details](https://github.com/MurilloY/Neuroplex/blob/main/benchmarks/erpnext-enriched/RESULTS.md#what-we-did-about-it)).

- **Code first:** the key code keeps a reserved part of `ask`'s answer; summaries show their first sentence there (`explain` has the rest).
- **Relevant flows and concepts only:** at most one of each, and only when its name is about the question.
- **Constants:** short constants and lookup tables near the relevant code are shown in full.
- **Ranking:** uses AI summaries, shows at most 3 members of one class, and searches each part of a question with several parts.
- **Guidance:** the server instructions and the `CLAUDE.md` block say summaries are a map: confirm details in the code. Run `neuroplex connect` again to refresh the block.
- **Enrichment:** tasks ask summaries to name where behaviour is decided (tables, constants, settings).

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
