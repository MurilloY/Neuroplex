---
title: Impact before you change
description: Find what depends on a function, file or endpoint before touching it.
---

`impact` follows the graph backwards from a node: its callers, importers, the HTTP clients that hit it, and what depends on those, up to a depth you choose.

```bash
neuroplex impact validateToken --brain ../your-project-brain
neuroplex impact validateToken --depth 5 --brain ../your-project-brain
```

The default depth is 3. Over MCP, `impact` takes `depth` from 1 to 10.

## Across repositories

In a [multi-repo brain](/guides/multi-repo/), a frontend HTTP call is linked to the backend route that serves it with a `requests` edge. So `impact` on a backend endpoint lists the frontend code that breaks. This is where the brain beats grep most clearly: in the FastAPI benchmark, cross-stack impact questions went from 50% to 100% correct.

## How two parts connect

`path` shows the chain of calls, imports and HTTP requests between two nodes:

```bash
neuroplex path LoginForm createSession --brain ../your-project-brain
```

`neighbors` lists what is directly connected to a node, optionally filtered by direction (`in`, `out`, `both`) and edge type.
