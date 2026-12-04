# Results: harder ERPNext questions

The questions, gold facts and win criteria were committed before the run, in [PLAN.md](PLAN.md) and [questions.json](questions.json). Every number below comes from [RESULTS-opus.md](RESULTS-opus.md), which is generated from the raw runs and judge verdicts in [opus/](opus/).

## Short version

On 12 new held-out questions, run with Opus 5.5, Neuroplex and Graphify **tie again on answer coverage**: 99% vs 99%, a difference of +0.2 pts [95% CI −1.2 to +1.8].

- **Harder for plain search:** without a tool, coverage fell from 100% on the first benchmark to 95%. Both tools add about 4 pts, but the difference is not significant for either one.
- **Speed:** Neuroplex answers 11% faster than Graphify (43.0 s vs 48.1 s) and reads 6% fewer input tokens. On the three impact questions it is the fastest mode, 24% faster than Graphify.
- **Tool use:** Neuroplex used its tool in 92% of runs, Graphify in 58%.
- **Cost:** the same ($0.335 vs $0.334).

One of the three pre-registered win criteria is met as measured. Coverage is still close to the ceiling, so these questions do not separate the two tools on accuracy either.

## Held-out, Opus 5.5

12 questions × 3 runs per mode, judged by Opus 5.5 with Sonnet 5.5 as second judge (98% agreement on 756 fact verdicts, Cohen's κ = 0.70).

| | Without tool | Graphify | Neuroplex |
|---|---|---|---|
| Answer coverage (LLM judge) | 95% | 99% | 99% |
| Gold facts named (string match) | 94% | 98% | 98% |
| Hallucinated citations (checker) | 0.4% | **0.3%** | 0.6% |
| Hallucinated citations (audited by hand) | 0.12% | 0.12% | **0.11%** |
| Ran out of turns | 3% | 0% | 0% |
| Used its tool | n/a | 58% | **92%** |
| Time to answer | 41.3 s | 48.1 s | **43.0 s** |
| Tool turns | 13.2 | 12.1 | **11.9** |
| Input tokens (incl. cache) | 330k | 342k | **320k** |
| Cost per answer (API-equivalent) | $0.348 | $0.334 | $0.335 |

Per question, Neuroplex and Graphify differ on only two of the 12:

- **Neuroplex ahead:** "where are Stock Ledger Entry rows built", 100% vs 93%.
- **Graphify ahead:** "how a Work Order learns what a Stock Entry transferred", 100% vs 95%.

The largest gain over plain search is on the Serial and Batch Bundle question: 62% without a tool, 95% with either tool.

### Hallucination audit

The checker flags any file path or `Class.method` in an answer that does not exist in the checkout. We read every flagged citation:

| | Without tool | Graphify | Neuroplex |
|---|---|---|---|
| Flagged by the checker | 7 of 1,631 | 5 of 1,700 | 11 of 1,809 |
| New files the answer proposes creating (the question asks for a change) | 3 | 3 | 3 |
| Names outside ERPNext (`override_doctype_class`, a Frappe hook) | 1 | 0 | 1 |
| Shortened paths that exist (`buying/.../services/status.py`) | 1 | 0 | 5 |
| **Real errors** | **2** | **2** | **2** |

The real errors:

- **Neuroplex:** `SerialAndBatchBundle.validate` and `.set_incoming_rate`. Both methods exist, but the class is spelled `SerialandBatchBundle`.
- **Graphify:** a file `serial_batch_bundle.py` that does not exist, and a field name that does not exist.
- **Without tool:** the same missing file, and a method placed in the wrong class.

### Win criteria (from PLAN.md)

| Criterion | Result |
|---|---|
| 1. Higher coverage than Graphify, paired 95% CI above zero | ❌ Tie: +0.2 pts, the interval includes zero |
| 2. Hallucination rate not higher than Graphify's | ❌ As measured: 0.6% vs 0.3%. After the audit above: 2 real errors each (0.11% vs 0.12%) |
| 3. Cost per answer not more than 10% higher | ✅ 0.3% higher |

The pre-registered metric is the checker's, so criterion 2 counts as not met. The audit is reported so the gap can be read correctly: it comes from shortened paths that the checker cannot resolve.

## What changed in Neuroplex before this run

The build used here (v5) was tuned on the 30 questions of the first benchmark, which serve as the development set for this one. It fixed the impact question Neuroplex lost there:

- **Browser code linked to Python:** JavaScript that calls a Python function by its dotted name (`frappe.call({method: "erpnext.….get_exchange_rate"})`) is now linked to that function.
- **Full dependents for impact questions:** `ask` lists every file that uses a symbol, grouped by file, instead of the first 12 names.

With Sonnet 5.5, that question went from 55% to 100% coverage. All 30 questions reached 98% ([RESULTS-dev-v5.md](../erpnext/RESULTS-dev-v5.md); the "held-out" label in that report refers to the first benchmark's split).

## What went wrong during the run

The first pass of Graphify runs was broken by our harness. The run script left out the path to Graphify's Python, and the harness's `graphify` wrapper then called itself forever. Every Graphify command and hook hung until it timed out.

All 36 Graphify runs from that pass were thrown away with their verdicts and run again with Graphify working. The harness now refuses to start if Graphify does not answer. Details are in [PLAN.md](PLAN.md#changes-made-during-the-run). The first ERPNext benchmark set the path correctly and is not affected.

For the record, the broken pass would have reported Graphify at 98% coverage and 199 s per answer, so it understated Graphify on both.

## What this means

- **Two independent sets, the same answer:** on ERPNext, with Opus, Neuroplex matches Graphify's accuracy. It is a little faster, uses fewer tokens, builds its graph 4.6× faster and needs no LLM tokens to build ([first benchmark](../erpnext/RESULTS.md)).
- **No accuracy win yet:** that claim needs questions where Opus fails much more often without help. Graphify's own benchmark reports 70.8% for plain search, but its questions are not published.
- **Next step:** write a set that targets that gap. It needs many-hop questions, fewer facts that a single grep finds, and a turn limit tighter than 14. It must be pre-registered the same way.
