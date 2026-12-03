# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 12 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

| | Neuroplex |
|---|---|
| Answer coverage (LLM judge) | 95% [90%–99%] |
| Answer quality (gold facts named) | 93% [85%–99%] |
| Hallucinated citations | 0.4% |
| Ran out of turns | 0% |
| Used its tool | 100% |
| Time to answer | 14.9 s |
| Tool turns | 4.7 |
| Input tokens (incl. cache) | 153k |
| Output tokens | 1,483 |
| Cost | $0.072 |

## By kind of question (LLM judge coverage)

| Kind | Neuroplex |
|---|---|
| locate (2) | 100% |
| flow (2) | 100% |
| impact (2) | 100% |
| relationship (2) | 89% |
| architecture (2) | 87% |
| change (2) | 93% |

## Per question

Each cell lists neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where does ERPNext stop a stock transaction that would make stock go negative, and what lets that check be skipped? | locate | dev | 16.0 s | 150k | 100% |
| How does ERPNext find the exchange rate between two currencies for a transaction date, and where does it fall back to when no rate is stored? | locate | dev | 13.3 s | 168k | 100% |
| How does submitting a Stock Entry end up writing Stock Ledger Entries and updating the stock balance? | flow | dev | 14.4 s | 140k | 100% |
| How does a Work Order turn into a Manufacture stock entry, and how does submitting that entry update the Work Order? | flow | dev | 25.0 s | 283k | 100% |
| If I change the signature of make_gl_entries in erpnext/accounts/general_ledger.py, which parts of the code are affected? | impact | dev | 14.5 s | 110k | 100% |
| Which classes inherit from StockController and would be affected by a change to it? | impact | dev | 12.9 s | 125k | 100% |
| How does the Payment Reconciliation tool link an unallocated payment to an outstanding invoice? | relationship | dev | 14.7 s | 164k | 78% |
| How is a customer's credit limit enforced when sales documents are submitted, and who can override it? | relationship | dev | 16.7 s | 166k | 100% |
| How does ERPNext compute stock valuation, and where are the FIFO, LIFO and Moving Average methods implemented? | architecture | dev | 17.4 s | 187k | 93% |
| How does ERPNext recalculate stock and accounting entries after a backdated stock transaction? | architecture | dev | 13.6 s | 113k | 81% |
| Where should I add a new validation that runs when a Purchase Order is submitted? | change | dev | 9.2 s | 97k | 87% |
| How do I add a new background job that runs every day? | change | dev | 11.6 s | 139k | 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns (as in Graphify's own benchmark). Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage** is Graphify's metric: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Graphify or Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
