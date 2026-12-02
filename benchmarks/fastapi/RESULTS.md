# Benchmark: fastapi/full-stack-fastapi-template

Claude Code (`sonnet`) answering 8 questions about [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) at `f8c6c14`. Averages over 16 runs per mode.

- **Without brain**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Brain available**: the same, plus the Neuroplex MCP server, with no instruction to use it.
- **Brain + guidance**: the same, plus one sentence telling the assistant to use the brain first (what `neuroplex connect` writes into the project's CLAUDE.md).

| | Without brain | Brain available | Brain + guidance |
|---|---|---|---|
| Time to answer | 14.8 s | 13.9 s (-6% ✅) | 12.1 s (-18% ✅) |
| Tool turns | 4.5 | 4.6 (+3%) | 3.6 (-21% ✅) |
| Input tokens (incl. cache) | 115k | 124k (+8%) | 127k (+11%) |
| Output tokens | 1,533 | 1,411 (-8% ✅) | 996 (-35% ✅) |
| Cost | $0.063 | $0.062 (-1% ✅) | $0.056 (-10% ✅) |
| Answer quality (gold facts found) | 94% | 95% (+2% ✅) | 100% (+7% ✅) |

## Brain + guidance across releases

Same questions and setup; earlier runs are kept in [results/history](results/history). Changes are relative to 0.7.0.

| | 0.7.0 | this version |
|---|---|---|
| Time to answer | 14.0 s | 12.1 s (-13% ✅) |
| Tool turns | 5.2 | 3.6 (-31% ✅) |
| Input tokens (incl. cache) | 145k | 127k (-13% ✅) |
| Output tokens | 1,385 | 996 (-28% ✅) |
| Cost | $0.072 | $0.056 (-22% ✅) |
| Answer quality (gold facts found) | 100% | 100% (=) |

## Per question

Each cell lists without brain / brain available / brain + guidance.

| Question | Kind | Time | Input tokens | Quality |
|---|---|---|---|---|
| Give me an overview of this project's architecture: its main parts and how they talk to each other. | architecture | 18.6 s / 12.5 s / 12.7 s | 109k / 73k / 91k | 100% / 100% / 100% |
| If I change the response shape of the backend endpoint that lists items, which frontend code is affected? | impact | 14.3 s / 13.2 s / 13.3 s | 111k / 114k / 147k | 50% / 63% / 100% |
| How does login work end to end, from the login page in the frontend to the database check in the backend? | flow | 24.8 s / 27.2 s / 19.7 s | 158k / 258k / 171k | 100% / 100% / 100% |
| Where is password recovery implemented, and how is the recovery email built and sent? | locate | 13.8 s / 14.3 s / 10.2 s | 110k / 111k / 110k | 100% / 100% / 100% |
| How does the backend decide whether the current user is allowed to delete an item? | business rule | 11.3 s / 10.2 s / 10.1 s | 107k / 108k / 129k | 100% / 100% / 100% |
| Which frontend components call the user-management endpoints of the backend? | cross-stack | 10.5 s / 10.3 s / 11.1 s | 72k / 72k / 109k | 100% / 100% / 100% |
| Where are settings such as the database connection URL and the allowed CORS origins defined, and how are they computed? | locate | 16.2 s / 13.4 s / 11.6 s | 145k / 146k / 148k | 100% / 100% / 100% |
| Which tests cover creating an item, and which HTTP endpoint do they call? | tests | 9.1 s / 10.4 s / 8.0 s | 107k / 108k / 110k | 100% / 100% / 100% |

## How it was measured

- Every mode runs `claude -p --output-format json` in the project folder with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools and the same system prompt (plus the one-sentence guidance in the guided mode).
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache reads and writes) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Answer quality** is the share of gold facts (files, functions and endpoints checked by hand in the code) that the answer mentions; see [questions.json](questions.json).
- Building the brain is a one-time cost and is not included above; see the [example's README](../../examples/full-stack-fastapi-template-brain/README.md).
- Reproduce with `node benchmarks/run.mjs` and `node benchmarks/report.mjs` (see [benchmarks/README.md](../README.md)). Raw runs are in [results/raw](results/raw).
