# Benchmark: fastapi/full-stack-fastapi-template

Claude Code (`sonnet`) answering 8 questions about [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) at `f8c6c14`. Averages over 16 runs per mode.

- **Without brain**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Brain available**: the same, plus the Neuroplex MCP server, with no instruction to use it.
- **Brain + guidance**: the same, plus one sentence telling the assistant to use the brain first (what `neuroplex connect` writes into the project's CLAUDE.md).

| | Without brain | Brain available | Brain + guidance |
|---|---|---|---|
| Time to answer | 14.8 s | 13.6 s (-8% ✅) | 14.0 s (-6% ✅) |
| Tool turns | 4.5 | 4.5 (=) | 5.2 (+15%) |
| Input tokens (incl. cache) | 115k | 105k (-8% ✅) | 145k (+27%) |
| Output tokens | 1,533 | 1,440 (-6% ✅) | 1,385 (-10% ✅) |
| Cost | $0.063 | $0.063 (=) | $0.072 (+15%) |
| Answer quality (gold facts found) | 92% | 92% (=) | 97% (+5% ✅) |

## Per question

Each cell lists without brain / brain available / brain + guidance.

| Question | Kind | Time | Input tokens | Quality |
|---|---|---|---|---|
| Give me an overview of this project's architecture: its main parts and how they talk to each other. | architecture | 18.6 s / 14.3 s / 13.9 s | 109k / 80k / 79k | 100% / 100% / 100% |
| If I change the response shape of the backend endpoint that lists items, which frontend code is affected? | impact | 14.3 s / 15.1 s / 15.7 s | 111k / 112k / 175k | 50% / 63% / 100% |
| How does login work end to end, from the login page in the frontend to the database check in the backend? | flow | 24.8 s / 23.7 s / 21.8 s | 158k / 157k / 223k | 100% / 100% / 100% |
| Where is password recovery implemented, and how is the recovery email built and sent? | locate | 13.8 s / 13.9 s / 14.2 s | 110k / 112k / 133k | 100% / 100% / 100% |
| How does the backend decide whether the current user is allowed to delete an item? | business rule | 11.3 s / 8.7 s / 9.2 s | 107k / 72k / 149k | 100% / 100% / 100% |
| Which frontend components call the user-management endpoints of the backend? | cross-stack | 10.5 s / 10.0 s / 10.9 s | 72k / 73k / 130k | 100% / 100% / 100% |
| Where are settings such as the database connection URL and the allowed CORS origins defined, and how are they computed? | locate | 16.2 s / 13.8 s / 16.1 s | 145k / 147k / 164k | 88% / 75% / 75% |
| Which tests cover creating an item, and which HTTP endpoint do they call? | tests | 9.1 s / 9.1 s / 9.9 s | 107k / 91k / 109k | 100% / 100% / 100% |

## How it was measured

- Every mode runs `claude -p --output-format json` in the project folder with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools and the same system prompt (plus the one-sentence guidance in the guided mode).
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache reads and writes) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Answer quality** is the share of gold facts (files, functions and endpoints checked by hand in the code) that the answer mentions; see [questions.json](questions.json).
- Building the brain is a one-time cost and is not included above; see the [example's README](../../examples/full-stack-fastapi-template-brain/README.md).
- Reproduce with `node benchmarks/run.mjs` and `node benchmarks/report.mjs` (see [benchmarks/README.md](../README.md)). Raw runs are in [results/raw](results/raw).
