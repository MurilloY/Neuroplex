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
| **Kotlin** | Spring, JAX-RS, Ktor | Retrofit, Ktor client, OkHttp, RestTemplate, WebClient |
| **Ruby** | Rails, Sinatra, Grape | Faraday, HTTParty, `Net::HTTP` and similar |
| **C / C++** | Crow, Drogon, cpp-httplib | cpp-httplib |

Also indexed, and searchable before any AI work:

- **Doc comments and docstrings** on symbols.
- **Markdown** docs, so your READMEs show up in search alongside the code.
- **CLI commands** and **MCP tools** defined in the code.

## Good to know

- **Kotlin and Java** in one project are linked both ways: calls, and classes that extend or implement each other.
- **Ruby** has no declared types, so a call is linked only when the receiver is clear: a class name, `self`, an association, or a variable assigned from `Model.new` or `Model.find`. Rails routes are read from `config/routes.rb` and linked to their controller actions; `concern` and `mount` are not followed.
- **C and C++** functions declared in a header and defined in another file are one symbol, at the definition. Names resolve only through `#include`s. The preprocessor does not run, so code built mostly from macros is read in part, and Drogon routes written as regular expressions are not reported.
