# Example brain: full-stack-fastapi-template

A complete **Neuroplex brain** of [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) (MIT, © Sebastián Ramírez) at commit `f8c6c14`: a FastAPI + SQLModel backend and a React + TypeScript frontend that talk through a generated OpenAPI client.

It was built with the `/neuroplex` skill exactly as a user would build one. You can explore it without installing anything:

- **Start here:** [notes/overview.md](notes/overview.md) and the project note [notes/project.md](notes/project.md).
- **Domain concepts:** [notes/concepts/](notes/concepts) has 13, e.g. [Authentication and JWT access tokens](notes/concepts/authentication-and-jwt-access-tokens.md) and [Items and ownership](notes/concepts/items-and-ownership.md).
- **End-to-end flows:** [notes/flows/](notes/flows) has 10, each going from the React page through the generated client to the FastAPI route and the database. See [Log in](notes/flows/log-in.md) or [Recover and reset a forgotten password](notes/flows/recover-and-reset-a-forgotten-password.md).
- **In Obsidian:** open the [`vault/`](vault) folder as a vault and turn on the graph view. It has 671 linked notes, colored by type.
- **The raw graph:** [`graph/nodes.jsonl`](graph/nodes.jsonl) and [`graph/edges.jsonl`](graph/edges.jsonl).

## What is in it

| | |
|---|---|
| Files scanned | 135 (43 Python, 84 TypeScript/TSX, 8 Markdown) |
| Graph | 799 nodes, 1,880 edges |
| Symbols | 549 (functions, classes, React components, FastAPI routes) |
| AI-written knowledge | 617 summaries, 13 concepts, 10 flows |
| Frontend → backend HTTP links | 75 (all 23 FastAPI routes are linked to their callers) |

The FastAPI routes are declared as `@router.get("/{id}")` in an `APIRouter(prefix="/items")`, mounted under `/api/v1`. The frontend calls them through a generated client (`frontend/src/client/sdk.gen.ts`). Neuroplex links the two, so `impact` on a route reaches the React components that depend on it:

```
$ neuroplex impact read_items --brain examples/full-stack-fastapi-template-brain
Changing read_items [route] (backend/app/api/routes/items.py:13) may affect …
Depth 1: ItemsService.readItems (frontend/src/client/sdk.gen.ts)     via requests
         test_read_items (backend/tests/api/routes/test_items.py)   via requests
Depth 2: getItemsQueryOptions (frontend/src/routes/_layout/items.tsx)
Depth 3: ItemsTableContent (frontend/src/routes/_layout/items.tsx)
```

The vendored shadcn/ui primitives (`frontend/src/components/ui/`) were excluded (`scan.exclude` in [neuroplex.json](neuroplex.json)). They are third-party building blocks, and summarizing them would add cost without adding understanding.

## What it cost to build

| Step | Time | Cost |
|---|---|---|
| `neuroplex scan` (structural graph) | 0.7 s | free, no AI |
| Enrichment with `/neuroplex` (40 tasks: modules, project, concepts, flows) | ~16 min | ~318k tokens, once |
| `neuroplex build` (notes, overview, Obsidian vault) | < 1 s | free |

Enrichment is a one-time cost. Later changes only re-summarize what changed (`neuroplex update`, or auto-sync).

## Does it help?

See the benchmark: [benchmarks/fastapi/RESULTS.md](../../benchmarks/fastapi/RESULTS.md). The same 8 questions are answered by Claude Code without the brain, with the brain merely available, and with the brain plus a one-line instruction to use it. In short:

- **Answer quality** went from 94% to 100%. On the impact question ("which frontend code is affected if the items endpoint changes?") it went from 50% to 100%.
- **Time** was 18% faster, with 21% fewer turns, and each question cost 10% less.
- **Input tokens** were 11% higher on this medium-sized project: every turn re-reads Claude Code's own context, and loading the MCP tool costs one extra turn.

## Use it yourself

```bash
git clone https://github.com/fastapi/full-stack-fastapi-template
npx neuroplex scan full-stack-fastapi-template --brain examples/full-stack-fastapi-template-brain   # links it to your checkout; knowledge is kept
npx neuroplex connect --brain examples/full-stack-fastapi-template-brain                           # MCP server + CLAUDE.md guidance
```
