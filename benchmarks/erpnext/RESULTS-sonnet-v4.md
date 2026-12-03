# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 18 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).
- **Graphify**: the same, plus Graphify 0.9.125 set up the way `graphify claude install` does it: the `graphify` CLI, its CLAUDE.md section and its PreToolUse hooks. Graph built with `graphify extract --code-only` (AST only, no LLM) and communities named with Claude.

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex | Graphify |
|---|---|---|---|
| Answer coverage (LLM judge) | 96% [93%–99%] | 96% [90%–99%] (-1%) | 97% [94%–99%] (+1% ✅) |
| Answer quality (gold facts named) | 93% [88%–97%] | 93% [87%–98%] (=) | 94% [89%–98%] (+1% ✅) |
| Hallucinated citations | 0.6% | 0.3% | 0.4% |
| Ran out of turns | 0% | 0% | 0% |
| Used its tool | n/a | 96% | 100% |
| Time to answer | 18.6 s | 16.3 s (-13% ✅) | 29.2 s (+57%) |
| Tool turns | 6.6 | 5.2 (-22% ✅) | 6.2 (-6% ✅) |
| Input tokens (incl. cache) | 169k | 154k (-9% ✅) | 174k (+3%) |
| Output tokens | 2,068 | 1,687 (-18% ✅) | 1,913 (-7% ✅) |
| Cost | $0.089 | $0.080 (-11% ✅) | $0.089 (-1% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Graphify | LLM judge coverage | -1.3 pts [-7.1 pts to +2.5 pts] | 6 / 4 / 8 | 0.635 |
| Neuroplex vs Graphify | gold facts named | -1.3 pts [-7.8 pts to +3.5 pts] | 6 / 4 / 8 | 0.627 |
| Neuroplex vs Without tool | LLM judge coverage | -0.5 pts [-5.4 pts to +3.3 pts] | 4 / 4 / 10 | 0.575 |
| Neuroplex vs Without tool | gold facts named | -0.3 pts [-6.3 pts to +5.1 pts] | 6 / 5 / 7 | 0.520 |
| Graphify vs Without tool | LLM judge coverage | +0.7 pts [-1.5 pts to +3.1 pts] | 4 / 3 / 11 | 0.272 |
| Graphify vs Without tool | gold facts named | +1.0 pts [-2.0 pts to +3.9 pts] | 4 / 3 / 11 | 0.263 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex | Graphify |
|---|---|---|---|
| locate (3) | 92% | 93% | 90% |
| flow (3) | 99% | 99% | 98% |
| impact (3) | 87% | 82% | 94% |
| relationship (3) | 98% | 99% | 99% |
| architecture (3) | 100% | 100% | 100% |
| change (3) | 100% | 100% | 100% |

## Per question

Each cell lists without tool / neuroplex / graphify.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 19.7 s / 13.2 s / 39.5 s | 190k / 137k / 202k | 97% / 97% / 89% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 11.6 s / 12.5 s / 33.2 s | 107k / 189k / 165k | 79% / 88% / 81% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 15.3 s / 10.6 s / 37.0 s | 124k / 88k / 167k | 100% / 94% / 100% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 29.2 s / 26.6 s / 51.9 s | 229k / 256k / 293k | 100% / 98% / 100% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 19.8 s / 15.5 s / 32.3 s | 182k / 168k / 115k | 100% / 100% / 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 15.8 s / 17.3 s / 28.0 s | 157k / 171k / 225k | 97% / 100% / 94% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 17.4 s / 14.7 s / 26.4 s | 111k / 114k / 136k | 88% / 55% / 100% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 28.7 s / 17.0 s / 36.3 s | 262k / 144k / 224k | 90% / 90% / 86% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 11.4 s / 10.2 s / 21.0 s | 97k / 99k / 117k | 83% / 100% / 96% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 23.1 s / 18.4 s / 24.3 s | 219k / 206k / 171k | 100% / 98% / 100% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 10.6 s / 8.8 s / 19.5 s | 119k / 110k / 151k | 100% / 100% / 100% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 20.0 s / 21.0 s / 27.1 s | 194k / 237k / 225k | 95% / 100% / 98% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 25.6 s / 24.2 s / 37.3 s | 240k / 215k / 230k | 100% / 100% / 100% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 18.6 s / 17.8 s / 25.3 s | 153k / 152k / 160k | 100% / 100% / 100% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 13.8 s / 17.4 s / 21.7 s | 109k / 112k / 141k | 100% / 100% / 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 17.1 s / 15.9 s / 23.5 s | 242k / 124k / 191k | 100% / 100% / 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 23.1 s / 17.5 s / 23.1 s | 187k / 139k / 114k | 100% / 100% / 100% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 14.2 s / 14.8 s / 18.7 s | 126k / 114k / 101k | 100% / 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns (as in Graphify's own benchmark). Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage** is Graphify's metric: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Graphify or Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 98% of 1017 fact verdicts (Cohen's κ = 0.79). Coverage above uses claude-opus-5-5.
