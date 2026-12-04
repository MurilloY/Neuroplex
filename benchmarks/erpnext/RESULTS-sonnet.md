# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 30 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Without tool**: the assistant explores the code with Read, Grep, Glob, ls and find.
- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 96% [93%–99%] | 94% [91%–97%] (-2%) |
| Answer quality (gold facts named) | 93% [88%–97%] | 90% [85%–95%] (-3%) |
| Hallucinated citations | 0.4% | 0.4% |
| Ran out of turns | 0% | 0% |
| Used its tool | n/a | 98% |
| Time to answer | 18.6 s | 15.0 s (-20% ✅) |
| Tool turns | 6.6 | 4.5 (-32% ✅) |
| Input tokens (incl. cache) | 169k | 146k (-14% ✅) |
| Output tokens | 2,068 | 1,518 (-27% ✅) |
| Cost | $0.089 | $0.075 (-16% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Without tool | LLM judge coverage | -1.9 pts [-5.3 pts to +1.5 pts] | 3 / 9 / 6 | 0.862 |
| Neuroplex vs Without tool | gold facts named | -3.1 pts [-7.7 pts to +1.7 pts] | 3 / 9 / 6 | 0.902 |

## All questions (30)

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 96% [94%–98%] | 95% [92%–97%] (-2%) |
| Answer quality (gold facts named) | 94% [90%–97%] | 91% [86%–95%] (-3%) |
| Hallucinated citations | 0.4% | 0.4% |
| Ran out of turns | 0% | 0% |
| Used its tool | n/a | 99% |
| Time to answer | 19.1 s | 15.2 s (-21% ✅) |
| Tool turns | 6.9 | 4.6 (-34% ✅) |
| Input tokens (incl. cache) | 170k | 146k (-14% ✅) |
| Output tokens | 2,134 | 1,527 (-28% ✅) |
| Cost | $0.090 | $0.074 (-17% ✅) |

| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |
|---|---|---|---|---|
| Neuroplex vs Without tool | LLM judge coverage | -1.6 pts [-4.1 pts to +1.0 pts] | 5 / 12 / 13 | 0.902 |
| Neuroplex vs Without tool | gold facts named | -3.3 pts [-6.4 pts to +0.0 pts] | 4 / 13 / 13 | 0.973 |

## By kind of question (LLM judge coverage)

| Kind | Without tool | Neuroplex |
|---|---|---|
| locate (5) | 95% | 95% |
| flow (5) | 99% | 94% |
| impact (5) | 92% | 93% |
| relationship (5) | 95% | 96% |
| architecture (5) | 98% | 93% |
| change (5) | 98% | 98% |

## Per question

Each cell lists without tool / neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where does ERPNext stop a stock transaction that would make stock go negative, and what lets that check be skipped? | locate | dev | 27.3 s / 15.6 s | 253k / 141k | 100% / 100% |
| How does ERPNext find the exchange rate between two currencies for a transaction date, and where does it fall back to when no rate is stored? | locate | dev | 14.9 s / 13.2 s | 146k / 156k | 100% / 100% |
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 19.7 s / 13.6 s | 190k / 111k | 97% / 94% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 11.6 s / 11.3 s | 107k / 163k | 79% / 88% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 15.3 s / 10.2 s | 124k / 110k | 100% / 92% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 29.2 s / 22.8 s | 229k / 203k | 100% / 95% |
| How does submitting a Stock Entry end up writing Stock Ledger Entries and updating the stock balance? | flow | dev | 21.8 s / 13.3 s | 183k / 126k | 100% / 95% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 19.8 s / 16.0 s | 182k / 169k | 100% / 100% |
| How does a Work Order turn into a Manufacture stock entry, and how does submitting that entry update the Work Order? | flow | dev | 32.3 s / 20.3 s | 350k / 211k | 100% / 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 15.8 s / 11.3 s | 157k / 124k | 97% / 81% |
| If I change the signature of make_gl_entries in erpnext/accounts/general_ledger.py, which parts of the code are affected? | impact | dev | 22.8 s / 18.1 s | 158k / 149k | 100% / 100% |
| Which classes inherit from StockController and would be affected by a change to it? | impact | dev | 10.4 s / 11.5 s | 83k / 111k | 100% / 100% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 17.4 s / 16.5 s | 111k / 128k | 88% / 86% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 28.7 s / 19.3 s | 262k / 160k | 90% / 79% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 11.4 s / 8.6 s | 97k / 97k | 83% / 100% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 23.1 s / 16.9 s | 219k / 181k | 100% / 94% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 10.6 s / 13.4 s | 119k / 135k | 100% / 100% |
| How does the Payment Reconciliation tool link an unallocated payment to an outstanding invoice? | relationship | dev | 18.9 s / 19.3 s | 126k / 165k | 81% / 86% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 20.0 s / 17.5 s | 194k / 171k | 95% / 100% |
| How is a customer's credit limit enforced when sales documents are submitted, and who can override it? | relationship | dev | 25.4 s / 18.1 s | 189k / 153k | 100% / 100% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 25.6 s / 19.9 s | 240k / 185k | 100% / 100% |
| How does ERPNext compute stock valuation, and where are the FIFO, LIFO and Moving Average methods implemented? | architecture | dev | 21.5 s / 18.1 s | 178k / 151k | 100% / 95% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 18.6 s / 14.8 s | 153k / 176k | 100% / 100% |
| How does ERPNext recalculate stock and accounting entries after a backdated stock transaction? | architecture | dev | 22.6 s / 17.2 s | 189k / 140k | 92% / 72% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 13.8 s / 14.7 s | 109k / 112k | 100% / 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 17.1 s / 11.1 s | 242k / 115k | 100% / 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 23.1 s / 18.9 s | 187k / 166k | 100% / 93% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 14.2 s / 12.9 s | 126k / 114k | 100% / 95% |
| Where should I add a new validation that runs when a Purchase Order is submitted? | change | dev | 11.3 s / 9.6 s | 107k / 109k | 90% / 100% |
| How do I add a new background job that runs every day? | change | dev | 9.3 s / 11.2 s | 83k / 149k | 100% / 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns. Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage**: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
- **Judge agreement**: claude-opus-5-5 and claude-sonnet-5-5 agree on 97% of 1116 fact verdicts (Cohen's κ = 0.76). Coverage above uses claude-opus-5-5.
