# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 30 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).
- **Graphify**: the same, plus Graphify 0.9.125 set up the way `graphify claude install` does it: the `graphify` CLI, its CLAUDE.md section and its PreToolUse hooks. Graph built with `graphify extract --code-only` (AST only, no LLM) and communities named with Claude.

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex | Graphify |
|---|---|---|---|
| Answer coverage (LLM judge) | 96% [93%–99%] | 94% [91%–97%] (-2%) | 97% [94%–99%] (+1% ✅) |
| Answer quality (gold facts named) | 93% [88%–97%] | 90% [85%–95%] (-3%) | 94% [89%–98%] (+1% ✅) |
| Hallucinated citations | 0.6% | 0.4% | 0.4% |
| Ran out of turns | 0% | 0% | 0% |
| Used its tool | n/a | 98% | 100% |
| Time to answer | 18.6 s | 15.0 s (-20% ✅) | 29.2 s (+57%) |
| Tool turns | 6.6 | 4.5 (-32% ✅) | 6.2 (-6% ✅) |
| Input tokens (incl. cache) | 169k | 146k (-14% ✅) | 174k (+3%) |
| Output tokens | 2,068 | 1,518 (-27% ✅) | 1,913 (-7% ✅) |
| Cost | $0.089 | $0.075 (-16% ✅) | $0.089 (-1% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Graphify | LLM judge coverage | -2.6 pts [-5.6 pts to +0.2 pts] | 4 / 8 / 6 | 0.967 |
| Neuroplex vs Graphify | gold facts named | -4.1 pts [-8.3 pts to -0.3 pts] | 3 / 7 / 8 | 0.984 |
| Neuroplex vs Without tool | LLM judge coverage | -1.9 pts [-5.3 pts to +1.5 pts] | 3 / 9 / 6 | 0.861 |
| Neuroplex vs Without tool | gold facts named | -3.1 pts [-7.6 pts to +1.7 pts] | 3 / 9 / 6 | 0.902 |
| Graphify vs Without tool | LLM judge coverage | +0.7 pts [-1.5 pts to +3.1 pts] | 4 / 3 / 11 | 0.272 |
| Graphify vs Without tool | gold facts named | +1.0 pts [-2.0 pts to +3.9 pts] | 4 / 3 / 11 | 0.263 |

## All questions (30)

| | Without tool | Neuroplex | Graphify |
|---|---|---|---|
| Answer coverage (LLM judge) | 96% [94%–98%] | 95% [92%–97%] (-2%) | 97% [95%–99%] (=) |
| Answer quality (gold facts named) | 94% [90%–97%] | 91% [86%–95%] (-3%) | 94% [90%–97%] (=) |
| Hallucinated citations | 0.5% | 0.4% | 0.3% |
| Ran out of turns | 0% | 0% | 0% |
| Used its tool | n/a | 99% | 100% |
| Time to answer | 19.1 s | 15.2 s (-21% ✅) | 29.6 s (+55%) |
| Tool turns | 6.9 | 4.6 (-34% ✅) | 6.4 (-7% ✅) |
| Input tokens (incl. cache) | 170k | 146k (-14% ✅) | 176k (+4%) |
| Output tokens | 2,134 | 1,527 (-28% ✅) | 1,968 (-8% ✅) |
| Cost | $0.090 | $0.074 (-17% ✅) | $0.090 (+1%) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Graphify | LLM judge coverage | -2.0 pts [-4.2 pts to +0.0 pts] | 6 / 11 / 13 | 0.972 |
| Neuroplex vs Graphify | gold facts named | -3.2 pts [-6.2 pts to -0.2 pts] | 6 / 10 / 14 | 0.985 |
| Neuroplex vs Without tool | LLM judge coverage | -1.6 pts [-4.1 pts to +1.0 pts] | 5 / 12 / 13 | 0.902 |
| Neuroplex vs Without tool | gold facts named | -3.3 pts [-6.4 pts to +0.1 pts] | 4 / 13 / 13 | 0.974 |
| Graphify vs Without tool | LLM judge coverage | +0.5 pts [-0.7 pts to +1.9 pts] | 5 / 4 / 21 | 0.237 |
| Graphify vs Without tool | gold facts named | -0.1 pts [-1.9 pts to +1.8 pts] | 4 / 6 / 20 | 0.548 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex | Graphify |
|---|---|---|---|
| locate (5) | 95% | 95% | 94% |
| flow (5) | 99% | 94% | 99% |
| impact (5) | 92% | 93% | 96% |
| relationship (5) | 95% | 96% | 96% |
| architecture (5) | 98% | 93% | 98% |
| change (5) | 98% | 98% | 99% |

## Per question

Each cell lists without tool / neuroplex / graphify.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where does ERPNext stop a stock transaction that would make stock go negative, and what lets that check be skipped? | locate | dev | 27.3 s / 15.6 s / 39.2 s | 253k / 141k / 163k | 100% / 100% / 100% |
| How does ERPNext find the exchange rate between two currencies for a transaction date, and where does it fall back to when no rate is stored? | locate | dev | 14.9 s / 13.2 s / 37.8 s | 146k / 156k / 181k | 100% / 100% / 100% |
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 19.7 s / 13.6 s / 39.5 s | 190k / 111k / 202k | 97% / 94% / 89% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 11.6 s / 11.3 s / 33.2 s | 107k / 163k / 165k | 79% / 88% / 81% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 15.3 s / 10.2 s / 37.0 s | 124k / 110k / 167k | 100% / 92% / 100% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 29.2 s / 22.8 s / 51.9 s | 229k / 203k / 293k | 100% / 95% / 100% |
| How does submitting a Stock Entry end up writing Stock Ledger Entries and updating the stock balance? | flow | dev | 21.8 s / 13.3 s / 48.8 s | 183k / 126k / 303k | 100% / 95% / 100% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 19.8 s / 16.0 s / 32.3 s | 182k / 169k / 115k | 100% / 100% / 100% |
| How does a Work Order turn into a Manufacture stock entry, and how does submitting that entry update the Work Order? | flow | dev | 32.3 s / 20.3 s / 37.0 s | 350k / 211k / 252k | 100% / 100% / 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 15.8 s / 11.3 s / 28.0 s | 157k / 124k / 225k | 97% / 81% / 94% |
| If I change the signature of make_gl_entries in erpnext/accounts/general_ledger.py, which parts of the code are affected? | impact | dev | 22.8 s / 18.1 s / 30.9 s | 158k / 149k / 163k | 100% / 100% / 100% |
| Which classes inherit from StockController and would be affected by a change to it? | impact | dev | 10.4 s / 11.5 s / 19.6 s | 83k / 111k / 101k | 100% / 100% / 100% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 17.4 s / 16.5 s / 26.4 s | 111k / 128k / 136k | 88% / 86% / 100% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 28.7 s / 19.3 s / 36.3 s | 262k / 160k / 224k | 90% / 79% / 86% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 11.4 s / 8.6 s / 21.0 s | 97k / 97k / 117k | 83% / 100% / 96% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 23.1 s / 16.9 s / 24.3 s | 219k / 181k / 171k | 100% / 94% / 100% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 10.6 s / 13.4 s / 19.5 s | 119k / 135k / 151k | 100% / 100% / 100% |
| How does the Payment Reconciliation tool link an unallocated payment to an outstanding invoice? | relationship | dev | 18.9 s / 19.3 s / 24.3 s | 126k / 165k / 157k | 81% / 86% / 81% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 20.0 s / 17.5 s / 27.1 s | 194k / 171k / 225k | 95% / 100% / 98% |
| How is a customer's credit limit enforced when sales documents are submitted, and who can override it? | relationship | dev | 25.4 s / 18.1 s / 28.1 s | 189k / 153k / 180k | 100% / 100% / 100% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 25.6 s / 19.9 s / 37.3 s | 240k / 185k / 230k | 100% / 100% / 100% |
| How does ERPNext compute stock valuation, and where are the FIFO, LIFO and Moving Average methods implemented? | architecture | dev | 21.5 s / 18.1 s / 24.0 s | 178k / 151k / 142k | 100% / 95% / 98% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 18.6 s / 14.8 s / 25.3 s | 153k / 176k / 160k | 100% / 100% / 100% |
| How does ERPNext recalculate stock and accounting entries after a backdated stock transaction? | architecture | dev | 22.6 s / 17.2 s / 35.7 s | 189k / 140k / 250k | 92% / 72% / 92% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 13.8 s / 14.7 s / 21.7 s | 109k / 112k / 141k | 100% / 100% / 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 17.1 s / 11.1 s / 23.5 s | 242k / 115k / 191k | 100% / 100% / 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 23.1 s / 18.9 s / 23.1 s | 187k / 166k / 114k | 100% / 93% / 100% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 14.2 s / 12.9 s / 18.7 s | 126k / 114k / 101k | 100% / 95% / 100% |
| Where should I add a new validation that runs when a Purchase Order is submitted? | change | dev | 11.3 s / 9.6 s / 19.1 s | 107k / 109k / 126k | 90% / 100% / 93% |
| How do I add a new background job that runs every day? | change | dev | 9.3 s / 11.2 s / 17.7 s | 83k / 149k / 125k | 100% / 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns (as in Graphify's own benchmark). Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage** is Graphify's metric: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Graphify or Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 97% of 1674 fact verdicts (Cohen's κ = 0.74). Coverage above uses claude-opus-5-5.
