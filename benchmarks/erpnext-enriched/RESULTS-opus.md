# Benchmark: frappe/erpnext

Claude Code (`claude-opus-5-5`) answering 12 of 12 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex (scan only)**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).
- **Neuroplex (enriched)**: the same as Neuroplex (scan only), on a copy of that brain where the stock and accounts modules were enriched with AI summaries (see [PLAN.md](PLAN.md)).

## Held-out questions (12)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex (scan only) | Neuroplex (enriched) |
|---|---|---|---|
| Answer coverage (LLM judge) | 95% [88%–100%] | 99% [98%–100%] (+4% ✅) | 97% [95%–100%] (+2% ✅) |
| Answer quality (gold facts named) | 94% [87%–99%] | 98% [96%–100%] (+5% ✅) | 97% [93%–100%] (+3% ✅) |
| Hallucinated citations | 0.4% | 0.3% | 0.2% |
| Ran out of turns | 3% | 0% | 0% |
| Used its tool | n/a | 92% | 94% |
| Time to answer | 41.3 s | 43.0 s (+4%) | 34.5 s (-16% ✅) |
| Tool turns | 13.2 | 11.9 (-10% ✅) | 12.2 (-8% ✅) |
| Input tokens (incl. cache) | 330k | 320k (-3% ✅) | 320k (-3% ✅) |
| Output tokens | 4,077 | 3,834 (-6% ✅) | 3,753 (-8% ✅) |
| Cost | $0.348 | $0.335 (-4% ✅) | $0.342 (-2% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex (enriched) vs Neuroplex (scan only) | LLM judge coverage | -1.4 pts [-3.0 pts to +0.0 pts] | 0 / 3 / 9 | 1.000 |
| Neuroplex (enriched) vs Neuroplex (scan only) | gold facts named | -1.6 pts [-3.6 pts to +0.0 pts] | 0 / 3 / 9 | 1.000 |
| Neuroplex (enriched) vs Without tool | LLM judge coverage | +2.2 pts [-0.4 pts to +6.7 pts] | 2 / 1 / 9 | 0.229 |
| Neuroplex (enriched) vs Without tool | gold facts named | +2.8 pts [-1.6 pts to +7.5 pts] | 3 / 1 / 8 | 0.144 |
| Neuroplex (scan only) vs Without tool | LLM judge coverage | +3.6 pts [+0.0 pts to +9.1 pts] | 2 / 0 / 10 | 0.112 |
| Neuroplex (scan only) vs Without tool | gold facts named | +4.4 pts [+0.0 pts to +9.5 pts] | 3 / 0 / 9 | 0.037 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex (scan only) | Neuroplex (enriched) |
|---|---|---|---|
| impact (3) | 100% | 100% | 100% |
| flow (2) | 98% | 98% | 96% |
| relationship (2) | 100% | 100% | 100% |
| architecture (2) | 81% | 98% | 94% |
| change (2) | 93% | 98% | 94% |
| locate (1) | 100% | 100% | 100% |

## Per question

Each cell lists without tool / neuroplex (scan only) / neuroplex (enriched).

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| If I change erpnext.stock.stock_ledger.make_sl_entries, which transaction documents are affected when they are submitted, including those that reach it through the controllers they inherit from? | impact | held-out | 51.4 s / 39.0 s / 38.1 s | 374k / 300k / 342k | 100% / 100% / 100% |
| What calls erpnext.accounts.party.get_party_account, both in Python and from the browser (JavaScript)? I need every place that would be affected if its signature changed. | impact | held-out | 35.7 s / 29.7 s / 25.7 s | 232k / 152k / 195k | 100% / 100% / 100% |
| What would be affected by a change to erpnext.stock.stock_balance.update_bin_qty: which documents call it, and which Bin quantities do they maintain through it? | impact | held-out | 37.7 s / 30.4 s / 28.6 s | 270k / 225k / 190k | 100% / 100% / 100% |
| When a Payment Entry against a Sales Invoice is submitted, how does the invoice's outstanding amount get updated? Trace it step by step. | flow | held-out | 45.9 s / 47.3 s / 36.4 s | 407k / 442k / 357k | 100% / 100% / 100% |
| When a Stock Entry of purpose "Material Transfer for Manufacture" is submitted, how does the linked Work Order learn how much material was transferred? | flow | held-out | 36.1 s / 76.2 s / 31.3 s | 328k / 334k / 391k | 95% / 95% / 93% |
| How does a Quality Inspection gate the submission of a Purchase Receipt, and which settings decide whether a missing, draft or rejected inspection blocks it? | relationship | held-out | 26.9 s / 26.8 s / 25.2 s | 204k / 217k / 295k | 100% / 100% / 100% |
| How is stock reserved against a Sales Order, and how is that reservation consumed as the goods are delivered? | relationship | held-out | 45.4 s / 48.7 s / 43.6 s | 331k / 349k / 383k | 100% / 100% / 100% |
| How does ERPNext stop accounting entries from being posted into a closed or frozen period? Name every layer that enforces it. | architecture | held-out | 44.8 s / 38.1 s / 41.1 s | 326k / 262k / 337k | 100% / 100% / 100% |
| How do Serial and Batch Bundles work across stock transactions: where are they created, how are they posted with the stock ledger, and how is their valuation computed? | architecture | held-out | 57.2 s / 56.6 s / 47.8 s | 624k / 530k / 407k | 62% / 95% / 88% |
| I need to add a new field to Stock Ledger Entry that every stock transaction must fill in. Where are the ledger rows built, so I know every place to set it? | change | held-out | 36.0 s / 45.0 s / 32.0 s | 252k / 285k / 270k | 100% / 100% / 100% |
| I want to add a new purpose to Stock Entry (for example "Material Quarantine") with its own behaviour on submit. What do I have to change? | change | held-out | 45.5 s / 41.7 s / 34.7 s | 365k / 411k / 327k | 86% / 95% / 88% |
| Where does ERPNext stop a Delivery Note or Purchase Receipt from delivering or receiving more than was ordered, and where do the allowed tolerances come from? | locate | held-out | 32.5 s / 36.6 s / 30.1 s | 242k / 332k / 346k | 100% / 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns. Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage**: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). These are the 12 questions of the [harder ERPNext set](../erpnext-hard/RESULTS.md). The baseline and scan-only runs are copied from there; only the enriched runs are new.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 98% of 756 fact verdicts (Cohen's κ = 0.79). Coverage above uses claude-opus-5-5.
