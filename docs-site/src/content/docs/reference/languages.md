---
title: Supported languages
description: Languages, HTTP frameworks and clients Neuroplex recognizes.
---

Neuroplex parses code locally with tree-sitter. For each language it maps files, modules, symbols, imports and calls, plus the HTTP routes a backend serves and the HTTP calls a client makes, so the two can be linked.

| Language | HTTP routes | HTTP clients |
|---|---|---|
| **TypeScript / JavaScript** | Express, NestJS | fetch, axios and similar |
| **Python** | Flask, FastAPI | requests, httpx |
| **C#** | ASP.NET controllers and minimal APIs | `HttpClient` |
| **Java** | Spring, JAX-RS | RestTemplate, WebClient, `HttpRequest` |
| **Go** | net/http, gin, echo, chi, fiber | net/http, resty |
| **Rust** | actix, Rocket, axum | reqwest |
| **PHP** | Laravel, Symfony | Laravel `Http`, Guzzle |

Also indexed, and searchable before any AI work:

- **Doc comments and docstrings** on symbols.
- **Markdown** docs, so your READMEs show up in search alongside the code.
- **CLI commands** and **MCP tools** defined in the code.

Next on the roadmap: Kotlin, Ruby and C++.
