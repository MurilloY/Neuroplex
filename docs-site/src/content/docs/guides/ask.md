---
title: Ask good questions
description: What to ask, and which tool answers it.
---

You talk to your assistant as usual. It picks the tool. These are the questions the brain answers best:

| You want to… | Ask your AI | Tool it reaches for |
|---|---|---|
| Get up to speed on an unfamiliar codebase | *"Give me an overview of this project"* | `overview` |
| Change something without breaking things | *"What breaks if I change `validateToken`?"* | `impact` |
| Follow a feature end to end | *"How does login work, from the form to the database?"* | `ask`, `flow` |
| Connect the frontend to the backend | *"Which screens call `GET /orders/{id}`?"* | `impact`, `path` |
| Find where something lives | *"Where is authentication handled?"* | `ask`, `search` |
| Read code from another repository | *"Show me `TicketService.getById` in the backend"* | `source` |

## Start with `ask`

`ask` takes a question or a few keywords and returns, in one call, the relevant nodes with their summaries, callers, entry points, dependents, matching flows and the key code. In the benchmarks, one `ask` was usually enough to answer.

## From the terminal

The same questions work without an assistant:

```bash
neuroplex ask "how does login work" --brain ../your-project-brain
neuroplex overview --brain ../your-project-brain
neuroplex search "authentication" --brain ../your-project-brain
neuroplex explain src/auth/login.ts --brain ../your-project-brain
neuroplex path handleLogin Session --brain ../your-project-brain
```

Add `--json` for machine-readable output.
