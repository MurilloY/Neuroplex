# Benchmarks

Does a Neuroplex brain make an AI assistant faster, cheaper and more accurate on a real codebase? These benchmarks answer the same questions with Claude Code in three ways:

- **without a brain**: the assistant explores the code with `Read`, `Grep`, `Glob`, `ls` and `find`;
- **brain available**: the same tools, plus the Neuroplex MCP server;
- **brain + guidance**: the same, plus one sentence telling the assistant to use the brain first (the note `neuroplex connect` writes into the project's `CLAUDE.md`).

The middle mode exists because of a finding: with the MCP server merely available, Claude often ignored it and used grep anyway.

| Suite | Project | Results |
|---|---|---|
| [`fastapi/`](fastapi) | [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) (FastAPI + React) | [RESULTS.md](fastapi/RESULTS.md) |

## What is measured

For each question and mode, `claude -p --output-format json` reports:

| Metric | Source |
|---|---|
| Time to answer | `duration_ms` |
| Tool turns | `num_turns` |
| Input tokens | `usage.input_tokens` + cache creation + cache reads |
| Output tokens | `usage.output_tokens` |
| Cost | `total_cost_usd` (API-equivalent) |
| Answer quality | share of the question's **gold facts** found in the answer (files, functions and endpoints checked by hand, in `questions.json`) |

All modes run in the project folder with no user settings (`--setting-sources ''`), no other MCP servers (`--strict-mcp-config`), the same read-only tools and the same system prompt. Building the brain is a one-time cost, reported separately in the example's README.

## Run it yourself

You need Node.js 20+, Claude Code (`claude`), and a checkout of the project at the commit in `questions.json`.

```bash
git clone https://github.com/fastapi/full-stack-fastapi-template ../full-stack-fastapi-template

# the brain is in examples/; point it at your checkout once
npx neuroplex scan ../full-stack-fastapi-template --brain examples/full-stack-fastapi-template-brain

node benchmarks/run.mjs --project ../full-stack-fastapi-template \
  --brain examples/full-stack-fastapi-template-brain --suite benchmarks/fastapi --repeat 3
node benchmarks/report.mjs --suite benchmarks/fastapi
```

Options:
- `--model` (default `sonnet`);
- `--only id1,id2`;
- `--modes baseline,brain,guided`;
- `--cli path/to/dist/cli/index.js`, to test an unreleased Neuroplex build.

Finished runs are skipped, so an interrupted benchmark resumes where it stopped.

**Each run uses your Claude usage.** A full suite is 8 questions × 3 modes × the number of repeats.

## Check `ask` without a model

`ask-check.mjs` runs `neuroplex ask` on every question of a suite and reports, per brain, the gold facts named in the output, the code snippets shown and whether the output hit its size budget. It costs nothing, so it is the loop for changing `ask`. It is not a result: the agent still decides what to read, and questions used to tune `ask` stop being held out.

```bash
node benchmarks/ask-check.mjs --suite benchmarks/erpnext-hard --project ../erpnext \
  --brain ../erpnext-brain --brain ../erpnext-brain-enriched --cli packages/npm/dist/cli/index.js
```
