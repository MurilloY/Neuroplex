# Benchmark: frappe/erpnext

Claude Code (`claude-opus-5-5`) answering 18 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 100% [100%–100%] | 99% [98%–100%] (-1%) |
| Answer quality (gold facts named) | 98% [95%–100%] | 97% [95%–99%] (-1%) |
| Hallucinated citations | 0.5% | 0.3% |
| Ran out of turns | 0% | 0% |
| Used its tool | n/a | 80% |
| Time to answer | 31.6 s | 26.6 s (-16% ✅) |
| Tool turns | 9.4 | 7.9 (-15% ✅) |
| Input tokens (incl. cache) | 260k | 240k (-8% ✅) |
| Output tokens | 3,125 | 2,559 (-18% ✅) |
| Cost | $0.275 | $0.225 (-18% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Without tool | LLM judge coverage | -0.6 pts [-2.0 pts to +0.3 pts] | 1 / 2 / 15 | 0.868 |
| Neuroplex vs Without tool | gold facts named | -0.8 pts [-2.2 pts to +0.6 pts] | 1 / 4 / 13 | 0.863 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex |
|---|---|---|
| locate (3) | 99% | 100% |
| flow (3) | 100% | 100% |
| impact (3) | 100% | 95% |
| relationship (3) | 100% | 100% |
| architecture (3) | 100% | 100% |
| change (3) | 100% | 100% |

## Per question

Each cell lists without tool / neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 29.2 s / 27.3 s | 231k / 235k | 100% / 100% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 29.3 s / 24.8 s | 310k / 283k | 100% / 100% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 27.1 s / 21.4 s | 261k / 218k | 97% / 100% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 49.6 s / 40.0 s | 382k / 339k | 100% / 100% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 33.2 s / 25.8 s | 282k / 209k | 100% / 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 34.9 s / 34.8 s | 286k / 373k | 100% / 100% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 36.8 s / 26.3 s | 256k / 185k | 100% / 90% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 46.3 s / 35.3 s | 414k / 290k | 100% / 95% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 27.3 s / 16.8 s | 207k / 158k | 100% / 100% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 29.1 s / 27.5 s | 221k / 229k | 100% / 100% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 10.9 s / 11.3 s | 107k / 108k | 100% / 100% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 32.9 s / 30.7 s | 307k / 299k | 100% / 100% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 48.7 s / 41.7 s | 377k / 416k | 100% / 100% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 23.1 s / 20.5 s | 154k / 124k | 100% / 100% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 21.8 s / 21.5 s | 178k / 144k | 100% / 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 32.0 s / 28.0 s | 318k / 299k | 100% / 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 33.2 s / 24.0 s | 198k / 206k | 100% / 100% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 24.1 s / 20.8 s | 186k / 198k | 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns. Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage**: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 99% of 678 fact verdicts (Cohen's κ = 0.58). Coverage above uses claude-opus-5-5.
