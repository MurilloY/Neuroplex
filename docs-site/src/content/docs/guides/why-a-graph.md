---
title: Why a graph
description: How a knowledge graph compares with reading files and with vector search, and when each one is enough.
---

An AI assistant that works on your code has to find the right code first. There are three common ways to do it. They are good at different things.

| | Neuroplex graph | Reading files (grep) | Vector search (RAG) |
|---|---|---|---|
| Finds code by name or text | Yes | Yes | Approximately |
| Finds code by meaning | Yes, through AI summaries and concepts | No | Yes |
| Knows who calls what | Yes, resolved calls and imports | Only by searching again | No |
| Follows an HTTP call to the route that serves it | Yes, even across repositories | No | No |
| Answers "what breaks if I change this?" | Yes, `impact` walks every dependent | Partially, one search at a time | No |
| Remembers what the AI learned | Yes, summaries and flows persist and go stale with the code | No, every session starts over | No |
| Costs to build | Seconds of local parsing; enrichment by your own assistant | Nothing | An embedding pass, repeated on changes |

## Reading files

Grep and file reads are exact and always fresh, and for a small change in a file you already know they are all you need. They become expensive when the question crosses files. To find what calls `validateToken`, then what calls those, the assistant searches, reads, searches again, and spends tokens and turns on every hop. Nothing it learns survives the session.

## Vector search

Embeddings find chunks that *sound like* the question, which helps when you don't know the names. But a chunk carries no structure: the search cannot say that a function is called by a route, that a route is requested by a frontend screen, or that changing a type breaks forty files. Results also drift as the code changes until the index is rebuilt.

## A graph

Neuroplex parses the code into nodes (modules, files, symbols, routes) and edges (imports, calls, HTTP requests, extends, implements). Your assistant then adds what parsing cannot know: what each part is for, the concepts of the domain, the flows end to end. Questions become walks over the graph:

- **"How does login work?"** `ask` returns the route, the handler, its callers and callees, the matching flow and the key code, in one call.
- **"What breaks if I change this?"** `impact` returns every dependent, direct and transitive, across repositories.
- **"How does the checkout screen reach the database?"** `path` returns the chain from one node to the other.

Grep still has a place: the brain tells the assistant where to look, and a file read confirms the detail. In the [benchmarks](/benchmarks/), that combination answered more questions correctly, with fewer hallucinated citations, in less time and for less money than the assistant alone.

## When you don't need it

On a small project you know by heart, or for a one-file change, the brain adds little. It pays off as the codebase grows, as questions cross files or repositories, and when the same code is explained again in every new session.
