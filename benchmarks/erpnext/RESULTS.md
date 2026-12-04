# Results: Neuroplex on ERPNext

The method was fixed in advance in [PLAN.md](PLAN.md). The questions and gold facts are in [questions.json](questions.json), and the build cost is in [BUILD.md](BUILD.md). Every number below comes from the reports generated next to this file, which are built from the raw runs and judge verdicts in each results folder.

## Short version

On the 18 held-out questions, run with Opus 5.5, Neuroplex **matches the accuracy** of Claude Code working without a tool (99% vs 100% coverage, no significant difference). It is also **faster, cheaper and cites fewer things that do not exist**:

- **Speed:** 16% faster (26.6 s vs 31.6 s), with 15% fewer tool turns.
- **Cost:** 18% cheaper per answer.
- **References:** 0.3% hallucinated citations, against 0.5%.
- **Build:** the brain builds in 184 s with **no LLM tokens**.

Two of the three win criteria are met. Coverage was at the ceiling, since Opus with grep and file reads alone answered almost every fact. That is why a [harder set of questions](../erpnext-hard/RESULTS.md) was written next.

## Held-out, Opus 5.5 (the deciding run)

18 questions × 3 runs per mode, judged by Opus 5.5 with Sonnet 5.5 as second judge. Two Neuroplex builds were run on these questions:

- **v3:** the build fixed before the full runs. This is the pre-registered decision run.
- **v4:** a release candidate, improved on the dev questions only.

| | Without tool | Neuroplex v3 | Neuroplex v4 |
|---|---|---|---|
| Answer coverage (LLM judge) | 100% | 99% | 99% |
| Gold facts named (string match) | 98% | 97% | 98% |
| Hallucinated citations | 0.5% | **0.3%** | **0.3%** |
| Used its tool | n/a | 80% | 87% |
| Time to answer | 31.6 s | **26.6 s** | 29.8 s |
| Tool turns | 9.4 | **7.9** | 8.7 |
| Cost per answer (API-equivalent) | $0.275 | **$0.225** | $0.252 |

The coverage difference against working without a tool, paired by question, is −0.6 pts [95% CI −2.0 to +0.3] for v3 and −0.6 pts [−2.4 to +0.5] for v4. The judges agree on 99–100% of fact verdicts, with Cohen's κ of 0.58 (v3) and 0.87 (v4). κ is low for v3 because nearly every verdict is "covered", which leaves little for it to measure.

Full reports: [RESULTS-opus.md](RESULTS-opus.md) (v3) and [RESULTS-opus-v4.md](RESULTS-opus-v4.md) (v4).

### Win criteria

| Criterion | Result |
|---|---|
| 1. Higher coverage, paired 95% CI above zero | ❌ Tie: −0.6 pts, the interval includes zero |
| 2. Hallucination rate not higher | ✅ 0.3% vs 0.5% |
| 3. Cost per answer not more than 10% higher | ✅ 18% lower (v3), 8% lower (v4) |

## Repeat with Sonnet 5.5

All 30 questions were run with Sonnet 5.5 and the v3 build ([RESULTS-sonnet.md](RESULTS-sonnet.md)). On the held-out questions, Neuroplex v3 trailed working without a tool by 1.9 pts of coverage (CI −5.3 to +1.5) while being 20% faster and 16% cheaper. It often answered after a single `ask` call.

That result drove the v4 changes, which were tuned on the 12 **dev** questions only:

- **Entry points:** `ask` walks callers up to their entry points (framework hooks, scheduler tables, routes).
- **Tests out of the way:** tests are kept out of the caller and dependent lists.
- **New guidance:** the agent is told to check that its answer covers what triggers the code, the functions that do the work and what they write.

| Dev questions (12), Sonnet | Without tool | Neuroplex v3 | Neuroplex v4 |
|---|---|---|---|
| Answer coverage | 96.9% | 95.7% | **97.3%** |
| Cost per answer | $0.091 | $0.073 | $0.082 |
| Time to answer | 21.3 s | 18.5 s | 19.1 s |

On held-out with Sonnet, v4 closes most of the gap ([RESULTS-sonnet-v4.md](RESULTS-sonnet-v4.md)): 96% vs 96%, a difference of −0.5 pts [−5.5 to +3.3]. It is also 13% faster and 11% cheaper.

The largest remaining miss was an impact question about `get_exchange_rate`. That function has many callers, including JavaScript that calls it by its dotted name. Neuroplex v5 links those browser calls to the Python function and lists every dependent file. With Sonnet, that question went from 55% to 100% ([RESULTS-dev-v5.md](RESULTS-dev-v5.md)). Since these questions were used to develop v5, v5 was validated on a [new held-out set](../erpnext-hard/RESULTS.md).

## Building the brain

| | Neuroplex (`neuroplex scan`) |
|---|---|
| Build time | **184 s** |
| LLM tokens | **0** |
| On disk | 36 MB |

## Caveats

- **Ceiling effect:** Opus answers these questions almost perfectly with grep and file reads alone (100% coverage), so they cannot show an accuracy gain.
- **No AI enrichment:** Neuroplex ran on its structural scan alone. Its AI summaries, concepts and flows were not built for ERPNext.
- **Shared baseline runs:** the baseline runs are shared between the v3 and v4 tables. The `opus-v4` and `sonnet-v4` folders contain copies of them, so each report can be regenerated on its own.
- **Usage limits:** runs were spread over several subscription windows. No run was recorded from a failed call.
