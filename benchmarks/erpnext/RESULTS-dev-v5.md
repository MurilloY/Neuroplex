# Benchmark: frappe/erpnext

Claude Code (`claude-sonnet-5-5`) answering 30 of 30 questions about [frappe/erpnext](https://github.com/frappe/erpnext) at `8e29835`, 3 run(s) per question and mode.

- **Neuroplex**: the same, plus the Neuroplex MCP server and the one-sentence guidance `neuroplex connect` writes. Brain built with `neuroplex scan` (structural only, no AI enrichment).

## Held-out questions (18)

The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.

| | Neuroplex |
|---|---|
| Answer coverage (LLM judge) | 97% [95%–99%] |
| Answer quality (gold facts named) | 95% [91%–99%] |
| Hallucinated citations | 0.2% |
| Ran out of turns | 0% |
| Used its tool | 98% |
| Time to answer | 17.2 s |
| Tool turns | 5.1 |
| Input tokens (incl. cache) | 157k |
| Output tokens | 1,720 |
| Cost | $0.080 |

## All questions (30)

| | Neuroplex |
|---|---|
| Answer coverage (LLM judge) | 98% [96%–99%] |
| Answer quality (gold facts named) | 95% [92%–98%] |
| Hallucinated citations | 0.2% |
| Ran out of turns | 0% |
| Used its tool | 99% |
| Time to answer | 18.2 s |
| Tool turns | 5.4 |
| Input tokens (incl. cache) | 164k |
| Output tokens | 1,768 |
| Cost | $0.081 |

## By kind of question (LLM judge coverage)

| Kind | Neuroplex |
|---|---|
| locate (5) | 93% |
| flow (5) | 100% |
| impact (5) | 100% |
| relationship (5) | 96% |
| architecture (5) | 97% |
| change (5) | 98% |

## Per question

Each cell lists neuroplex.

| Question | Kind | Set | Time | Input tokens | Coverage |
|---|---|---|---|---|---|
| Where does ERPNext stop a stock transaction that would make stock go negative, and what lets that check be skipped? | locate | dev | 17.2 s | 191k | 100% |
| How does ERPNext find the exchange rate between two currencies for a transaction date, and where does it fall back to when no rate is stored? | locate | dev | 14.8 s | 182k | 100% |
| Where and when does ERPNext check expenses against a Budget? | locate | held-out | 13.7 s | 125k | 97% |
| When an item is added to a Sales Invoice, how is its default income account chosen? | locate | held-out | 12.6 s | 164k | 86% |
| Where are the payment schedule and due dates of an invoice computed from its payment terms? | locate | held-out | 9.8 s | 86k | 83% |
| What happens, step by step, when a Sales Invoice is submitted? I care most about how the accounting entries get created. | flow | held-out | 25.7 s | 209k | 100% |
| How does submitting a Stock Entry end up writing Stock Ledger Entries and updating the stock balance? | flow | dev | 21.8 s | 207k | 100% |
| How is a Delivery Note created from a Sales Order? Explain how the items and quantities are carried over. | flow | held-out | 18.1 s | 182k | 100% |
| How does a Work Order turn into a Manufacture stock entry, and how does submitting that entry update the Work Order? | flow | dev | 22.7 s | 195k | 100% |
| When a user adds an item to a Sales Order, how is the item's rate determined? | flow | held-out | 17.8 s | 189k | 100% |
| If I change the signature of make_gl_entries in erpnext/accounts/general_ledger.py, which parts of the code are affected? | impact | dev | 17.1 s | 111k | 100% |
| Which classes inherit from StockController and would be affected by a change to it? | impact | dev | 16.5 s | 166k | 100% |
| What would be affected if I change erpnext.setup.utils.get_exchange_rate? | impact | held-out | 16.8 s | 114k | 100% |
| What calls erpnext.stock.get_item_details.get_item_details, and what would break if its arguments changed? | impact | held-out | 16.9 s | 144k | 100% |
| What depends on get_outstanding_invoices in erpnext/accounts/utils.py? | impact | held-out | 11.9 s | 111k | 100% |
| How does submitting a Delivery Note update the delivered quantity and delivery status of its Sales Order? | relationship | held-out | 22.1 s | 237k | 96% |
| What is the class hierarchy of the SalesInvoice controller, from the doctype class up to Frappe's Document? | relationship | held-out | 11.5 s | 149k | 100% |
| How does the Payment Reconciliation tool link an unallocated payment to an outstanding invoice? | relationship | dev | 21.1 s | 180k | 89% |
| How does a Landed Cost Voucher change the valuation of the Purchase Receipt it points to? | relationship | held-out | 21.0 s | 181k | 98% |
| How is a customer's credit limit enforced when sales documents are submitted, and who can override it? | relationship | dev | 27.8 s | 141k | 100% |
| How are accounting dimensions added to and enforced across ERPNext's doctypes? | architecture | held-out | 27.9 s | 216k | 100% |
| How does ERPNext compute stock valuation, and where are the FIFO, LIFO and Moving Average methods implemented? | architecture | dev | 22.2 s | 180k | 95% |
| How can country-specific (regional) code replace standard ERPNext behaviour? | architecture | held-out | 16.4 s | 137k | 100% |
| How does ERPNext recalculate stock and accounting entries after a backdated stock transaction? | architecture | dev | 32.9 s | 325k | 92% |
| How does ERPNext plug into the Frappe framework through its hooks? Name the main hook types it uses. | architecture | held-out | 15.0 s | 112k | 100% |
| I want a new custom field on Quotation items to be copied into the Sales Order items when a Sales Order is made from a Quotation. What do I need to change? | change | held-out | 16.3 s | 164k | 100% |
| I need to change how taxes are calculated for all sales and purchase transactions. Which code do I have to change, on the server and in the browser? | change | held-out | 24.0 s | 198k | 100% |
| I want to add a new condition that restricts when a Pricing Rule applies. Where are pricing rules matched to a transaction? | change | held-out | 12.9 s | 113k | 95% |
| Where should I add a new validation that runs when a Purchase Order is submitted? | change | dev | 8.4 s | 73k | 97% |
| How do I add a new background job that runs every day? | change | dev | 12.6 s | 126k | 100% |

## How it was measured

- Every mode runs `claude -p` in the ERPNext checkout with no user settings, no other MCP servers (`--strict-mcp-config`), the same read-only tools, the same system prompt and at most 14 turns (as in Graphify's own benchmark). Each mode adds only its own tool and the instructions its installer writes.
- **Answer coverage** is Graphify's metric: an LLM judge marks each gold fact covered, partial or missing, quoting the answer, and coverage = (covered + 0.5 × partial) / total. The judge never sees which mode answered (tool names are masked). Intervals are 95% bootstrap intervals over questions; the paired comparison resamples the per-question difference.
- **Answer quality** is the share of gold facts whose name appears in the answer (deterministic cross-check). **Hallucinated citations** are file paths and code identifiers in the answer that do not exist in the checkout.
- **Ran out of turns** counts runs that hit the 14-turn cap without an answer (they score 0). **Used its tool** is the share of runs that called Graphify or Neuroplex at least once.
- Questions and gold facts were written from the code before any run and checked by an independent reviewer; see [questions.json](questions.json) and [PLAN.md](PLAN.md). Improvements to Neuroplex were tuned on the dev questions only.
- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache) and output. **Cost** is Claude Code's reported API-equivalent cost.
