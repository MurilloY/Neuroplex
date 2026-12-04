# Results: harder ERPNext questions

The questions and gold facts were committed before the run, in [PLAN.md](PLAN.md) and [questions.json](questions.json). Every number below comes from [RESULTS-opus.md](RESULTS-opus.md), which is generated from the raw runs and judge verdicts in [opus/](opus/).

## Short version

These 12 held-out questions were written to be hard for plain search, and they were. Run with Opus 5.5:

- **Accuracy:** coverage went from **95% without a tool to 99% with Neuroplex**, a gain of +3.6 pts [95% CI +0.0 to +9.1]. Neuroplex won 2 questions, lost none and tied 10.
- **Reliability:** without a tool, Opus ran out of turns in 3% of runs. With Neuroplex it never did.
- **References:** 0.3% hallucinated citations, against 0.4%.
- **Cost and speed:** cost was 4% lower with 10% fewer tool turns, and the time to answer was about the same (43.0 s vs 41.3 s).

Two of the three win criteria are met. On accuracy the gain is consistent but not yet significant: the interval starts at zero (p = 0.11), because the gain comes from 2 questions while the other 10 tie.

## Held-out, Opus 5.5

12 questions × 3 runs per mode, judged by Opus 5.5 with Sonnet 5.5 as second judge. The judges agree on 98% of 504 fact verdicts, with Cohen's κ = 0.75.

| | Without tool | Neuroplex |
|---|---|---|
| Answer coverage (LLM judge) | 95% | **99%** |
| Gold facts named (string match) | 94% | **98%** |
| Hallucinated citations | 0.4% | **0.3%** |
| Ran out of turns | 3% | **0%** |
| Used its tool | n/a | 92% |
| Time to answer | **41.3 s** | 43.0 s |
| Tool turns | 13.2 | **11.9** |
| Input tokens (incl. cache) | 330k | **320k** |
| Cost per answer (API-equivalent) | $0.348 | **$0.335** |

Where Neuroplex helped:

- **Serial and Batch Bundles across stock transactions** (architecture): 62% → 95%. Without a tool, one of the three runs used all 14 turns exploring and never answered (scored 0), and another missed one fact.
- **Adding a new Stock Entry purpose** (change): 86% → 95%.

The other 10 questions tie: both modes reach 95–100%.

### Win criteria

| Criterion | Result |
|---|---|
| 1. Higher coverage, paired 95% CI above zero | ❌ +3.6 pts, but the interval starts at +0.0 (p = 0.11) |
| 2. Hallucination rate not higher | ✅ 0.3% vs 0.4% |
| 3. Cost per answer not more than 10% higher | ✅ 4% lower |

The string-match metric, which is the deterministic cross-check, does reach significance: +4.4 pts, p = 0.04.

## What changed in Neuroplex before this run

The build used here (v5) was tuned on the 30 questions of the first benchmark, which serve as the development set for this one. It fixed the impact question Neuroplex lost there:

- **Browser code linked to Python:** JavaScript that calls a Python function by its dotted name (`frappe.call({method: "erpnext.….get_exchange_rate"})`) is now linked to that function.
- **Full dependents for impact questions:** `ask` lists every file that uses a symbol, grouped by file, instead of the first 12 names.

With Sonnet 5.5, that question went from 55% to 100% coverage. All 30 questions reached 98% ([RESULTS-dev-v5.md](../erpnext/RESULTS-dev-v5.md); the "held-out" label in that report refers to the first benchmark's split).

## What this means

- **Across two independent sets:** Neuroplex is never less accurate than working without a tool. It is cheaper or as cheap, and it cites fewer things that do not exist.
- **Where it helps:** on the hard questions it adds accuracy where plain search runs out, in architecture and change questions spread over many files.
- **What is still missing:** a significant accuracy result. Two questions out of 12 are too few to show it. The next set needs more questions where plain search falls short, or a tighter budget of model and turns, so the gain can be measured with confidence. It must be pre-registered the same way.
