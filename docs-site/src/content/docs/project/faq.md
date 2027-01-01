---
title: FAQ
description: Common questions about what Neuroplex is, what it costs and where your code goes.
---

## What is Neuroplex?

A command-line tool and MCP server that turns a codebase into a knowledge graph, the *brain*. It maps files, modules, symbols, calls, imports and HTTP routes, stores what your AI learns about them, and lets any MCP-capable assistant query it instead of rereading the code.

## Which assistants does it work with?

Any assistant that speaks MCP: Claude Code, Cursor, VS Code with GitHub Copilot, Codex and others. Claude Code gets one-command setup with `neuroplex connect` and the `/neuroplex` skill; the others take a few lines of config. See [Connect your AI](/start/connect/).

## Is it free?

Yes. The CLI and the MCP server are open source under Apache 2.0, with no account and no usage limits. [Neuroplex Cloud](https://neuroplex.dev/#cloud), a hosted way to share a brain, is optional and not out yet.

## Does my code leave my machine?

No. Parsing, the graph and the server all run locally, and the CLI sends no data anywhere by itself. The AI knowledge is written by the assistant you already use, under whatever terms you already have with it.

## Does building a brain cost LLM tokens?

The structural map costs none: it is parsed with tree-sitter. The ERPNext brain, about 700k lines, builds in 184 seconds. Summaries, concepts and flows are written by your own assistant when you run `/neuroplex`, and the brain is useful before that step is finished.

## How is it different from grep or vector search?

Grep finds text and vector search finds similar chunks. Neither knows that this function is called by that route, which a frontend screen requests. The graph does. See [Why a graph](/guides/why-a-graph/).

## Which languages are supported?

TypeScript and JavaScript, Python, C#, Java, Kotlin, Go, Rust, PHP, Ruby and C/C++, with HTTP routes and clients for their main frameworks. Markdown docs are indexed too. See [Supported languages](/reference/languages/).

## Does it stay up to date as the code changes?

`neuroplex update` or `/neuroplex-update` rescans what changed and flags the AI knowledge that depends on it as stale. With auto-sync, a running server follows your main branch on its own. See [Keep it fresh](/guides/keep-fresh/).

## Can my team share one brain?

Yes. Serve it over HTTP with a token, on a VM or in Docker, and every teammate's assistant connects to the same graph. See [Shared brain for a team](/team/shared-brain/).

## Where does the brain live? Should I commit it?

Next to your project, in `../your-project-brain`, as its own git repository. Commit it there, not in your code repository, so teammates can pull the same knowledge.

## Something else?

[Open an issue](https://github.com/MurilloY/Neuroplex/issues) or write to [hello@neuroplex.dev](mailto:hello@neuroplex.dev).
