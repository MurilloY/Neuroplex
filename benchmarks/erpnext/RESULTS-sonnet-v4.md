# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 18 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 96% [93%–99%] | 96% [90%–99%] (-1%) |
| Answer quality (gold facts named) | 93% [88%–97%] | 93% [87%–98%] (=) |
| Hallucinated citations | 0.4% | 0.3% |
| Ran out of turns | 0% | 0% |
| Used its tool | n/a | 96% |
| Time to answer | 18.6 s | 16.3 s (-13% ✅) |
| Tool turns | 6.6 | 5.2 (-22% ✅) |
| Input tokens (incl. cache) | 169k | 154k (-9% ✅) |
| Output tokens | 2,068 | 1,687 (-18% ✅) |
| Cost | $0.089 | $0.080 (-11% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Without tool | LLM judge coverage | -0.5 pts [-5.5 pts to +3.3 pts] | 4 / 4 / 10 | 0.572 |
| Neuroplex vs Without tool | gold facts named | -0.3 pts [-6.3 pts to +5.0 pts] | 6 / 5 / 7 | 0.522 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex |
|---|---|---|
| locate (3) | 92% | 93% |
| flow (3) | 99% | 99% |
| impact (3) | 87% | 82% |
| relationship (3) | 98% | 99% |
| architecture (3) | 100% | 100% |
| change (3) | 100% | 100% |

## Per question

Each cell lists without tool / neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 19.7 s / 13.2 s | 190k / 137k | 97% / 97% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 11.6 s / 12.5 s | 107k / 189k | 79% / 88% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 15.3 s / 10.6 s | 124k / 88k | 100% / 94% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 29.2 s / 26.6 s | 229k / 256k | 100% / 98% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 19.8 s / 15.5 s | 182k / 168k | 100% / 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 15.8 s / 17.3 s | 157k / 171k | 97% / 100% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 17.4 s / 14.7 s | 111k / 114k | 88% / 55% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 28.7 s / 17.0 s | 262k / 144k | 90% / 90% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 11.4 s / 10.2 s | 97k / 99k | 83% / 100% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 23.1 s / 18.4 s | 219k / 206k | 100% / 98% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 10.6 s / 8.8 s | 119k / 110k | 100% / 100% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 20.0 s / 21.0 s | 194k / 237k | 95% / 100% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 25.6 s / 24.2 s | 240k / 215k | 100% / 100% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 18.6 s / 17.8 s | 153k / 152k | 100% / 100% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 13.8 s / 17.4 s | 109k / 112k | 100% / 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 17.1 s / 15.9 s | 242k / 124k | 100% / 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 23.1 s / 17.5 s | 187k / 139k | 100% / 100% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 14.2 s / 14.8 s | 126k / 114k | 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns. Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage**: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 98% of 678 fact verdicts (Cohen's κ = 0.81). Coverage above uses claude-opus-5-5.
