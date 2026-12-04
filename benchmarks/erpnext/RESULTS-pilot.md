# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 3 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 1 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 100% [100%–100%] | 100% [100%–100%] (=) |
| Answer quality (gold facts named) | 100% [100%–100%] | 100% [100%–100%] (=) |
| Hallucinated citations | 0.0% | 0.0% |
| Ran out of turns | 0% | 0% |
| Used its tool | n/a | 100% |
| Time to answer | 23.5 s | 22.7 s (-3% ✅) |
| Tool turns | 8.7 | 8.3 (-4% ✅) |
| Input tokens (incl. cache) | 206k | 231k (+12%) |
| Output tokens | 2,645 | 2,223 (-16% ✅) |
| Cost | $0.103 | $0.097 (-5% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Without tool | LLM judge coverage | +0.0 pts [+0.0 pts to +0.0 pts] | 0 / 0 / 3 | 1.000 |
| Neuroplex vs Without tool | gold facts named | +0.0 pts [+0.0 pts to +0.0 pts] | 0 / 0 / 3 | 1.000 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex |
|---|---|---|
| locate (1) | 100% | 100% |
| flow (1) | 100% | 100% |
| architecture (1) | 100% | 100% |

## Per question

Each cell lists without tool / neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where does ERPNext stop a stock transaction that would make stock go negative, and what lets that check be skipped? | locate | dev | 18.7 s / 24.1 s | 153k / 275k | 100% / 100% |
| How does submitting a Stock Entry end up writing Stock Ledger Entries and updating the stock balance? | flow | dev | 33.2 s / 15.6 s | 317k / 189k | 100% / 100% |
| How does ERPNext compute stock valuation, and where are the FIFO, LIFO and Moving Average methods implemented? | architecture | dev | 18.8 s / 28.5 s | 150k / 228k | 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns. Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage**: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
