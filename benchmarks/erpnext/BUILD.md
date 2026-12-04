# Building the brain

One-time cost of building the Neuroplex brain for ERPNext at `8e29835`: 6,114 tracked files, about 600k lines of Python and 100k of JavaScript. The machine was a Windows 11 desktop with 16 workers.

| | Neuroplex 0.8 (`neuroplex scan`) |
|---|---|
| Build time | **184 s** |
| LLM tokens | **0** |
| Graph | 34,260 nodes (1,066 modules, 4,252 files, 28,805 symbols, 136 packages), 93,426 edges |
| On disk | 36 MB |

The brain comes from tree-sitter parsing with no LLM pass over the code. The v5 scan used for the [harder questions](../erpnext-hard/RESULTS.md) adds links from browser code to Python, for 34,380 nodes and 94,574 edges.

Neuroplex can also add AI-written summaries, concepts and flows (`neuroplex tasks`). Doing that for all of ERPNext would be about 1,300 tasks, so it was not used. Every Neuroplex number in this benchmark comes from the structural scan alone.
