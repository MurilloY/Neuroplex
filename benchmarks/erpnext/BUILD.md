# Building the graphs

One-time cost of each tool on ERPNext at `8e29835` (6,114 tracked files, about 600k lines of Python and 100k of JavaScript). The machine was a Windows 11 desktop with 16 workers.

| | Graphify 0.9.125 | Neuroplex 0.8 |
|---|---|---|
| Command | `graphify extract . --code-only`, then `graphify cluster-only . --no-viz` and `graphify label . --backend=claude-cli` | `neuroplex scan` |
| Build time | 262 s extract + 32 s cluster + 559 s naming = **853 s** | **184 s** |
| LLM tokens | 1.31M input + 35k output, to name 2,622 communities | **0** |
| Graph | 42,728 nodes, 116,885 edges, 2,622 communities | 34,260 nodes (1,066 modules, 4,252 files, 28,805 symbols, 136 packages), 93,426 edges |
| On disk | 128 MB (`graph.json` alone is 64 MB) | 36 MB |

Both graphs come from tree-sitter-style parsing with no LLM pass over the code. Graphify's community names are the one LLM step. They are what the `/graphify` skill normally produces, so they were included to give Graphify its best setup.

Neuroplex can also add AI-written summaries, concepts and flows (`neuroplex tasks`). Doing that for all of ERPNext would be about 1,300 tasks, so it was not used. Every Neuroplex number in this benchmark comes from the structural scan alone.
