# Results: Neuroplex vs Graphify on ERPNext

Method and win criteria were fixed in advance in [PLAN.md](PLAN.md). The questions and gold facts are in [questions.json](questions.json), and the build costs are in [BUILD.md](BUILD.md). Every number below comes from the reports generated next to this file, which are built from the raw runs and judge verdicts in each results folder.

## Short version

On the 18 held-out questions, run with Opus 5.5, Neuroplex and Graphify **tie on answer coverage** (99% vs 99%, no significant difference). Neuroplex wins on everything else:

- **Speed:** answers 30% faster with the pre-registered v3 build, and 22% faster with v4.
- **Accuracy of references:** cites fewer files and functions that do not exist.
- **Tool use:** uses its tool more often.
- **Build:** its graph builds 4.6× faster with **no LLM tokens**. Graphify's build used 1.3M.

Only two of the three pre-registered win criteria are met. Coverage was at the ceiling for every mode, including plain grep/read, so these questions cannot separate the tools on accuracy.

## Held-out, Opus 5.5 (the deciding run)

18 questions × 3 runs per mode, judged by Opus 5.5 with Sonnet 5.5 as second judge. Two Neuroplex builds were run on these questions:

- **v3:** the build fixed before the full runs. This is the pre-registered decision run.
- **v4:** a release candidate, improved on the dev questions only.

| | Without tool | Graphify | Neuroplex v3 | Neuroplex v4 |
|---|---|---|---|---|
| Answer coverage (LLM judge) | 100% | 99% | 99% | 99% |
| Gold facts named (string match) | 98% | 98% | 97% | 98% |
| Hallucinated citations | 0.6% | 0.7% | **0.3%** | **0.3%** |
| Used its tool | n/a | 56% | 80% | 87% |
| Time to answer | 31.6 s | 38.2 s | **26.6 s** | 29.8 s |
| Tool turns | 9.4 | 9.4 | **7.9** | 8.7 |
| Cost per answer (API-equivalent) | $0.275 | $0.255 | **$0.225** | $0.252 |

The coverage difference between Neuroplex and Graphify, paired by question, is +0.3 pts [95% CI −1.3 to +1.9] for v3 and +0.3 pts [−2.1 to +2.6] for v4. Judge agreement was 99–100% of fact verdicts, with Cohen's κ of 0.73 (v3) and 0.89 (v4).

Full reports: [RESULTS-opus.md](RESULTS-opus.md) (v3) and [RESULTS-opus-v4.md](RESULTS-opus-v4.md) (v4).

### Win criteria (from PLAN.md)

| Criterion | Result |
|---|---|
| 1. Higher coverage than Graphify, paired 95% CI above zero | ❌ Tie: +0.3 pts, the interval includes zero |
| 2. Hallucination rate not higher than Graphify's | ✅ 0.3% vs 0.7% |
| 3. Cost per answer not more than 10% higher | ✅ 12% lower (v3); 1% lower (v4) |

## Repeat with Sonnet 5.5

All 30 questions were run with Sonnet 5.5 and the v3 build: [RESULTS-sonnet.md](RESULTS-sonnet.md). On the held-out questions Neuroplex v3 trailed Graphify by 2.6 pts of coverage (CI −5.6 to +0.2), while being 49% faster and 16% cheaper. It often answered after a single `ask` call.

That result drove the v4 changes, which were tuned on the 12 **dev** questions only:

- **Entry points:** `ask` now walks callers up to their entry points (framework hooks, scheduler tables, routes).
- **Tests out of the way:** tests are kept out of the caller and dependent lists.
- **New guidance:** the agent is told to check that its answer covers what triggers the code, the functions that do the work and what they write.

| Dev questions (12), Sonnet | Without tool | Graphify | Neuroplex v3 | Neuroplex v4 |
|---|---|---|---|---|
| Answer coverage | 96.9% | 96.9% | 95.7% | **97.3%** |
| Cost per answer | $0.091 | $0.093 | $0.073 | $0.082 |
| Time to answer | 21.3 s | 31.6 s | 18.5 s | 19.1 s |

On held-out with Sonnet, v4 closes most of the gap ([RESULTS-sonnet-v4.md](RESULTS-sonnet-v4.md)):

- **Coverage:** 96% vs 97% for Graphify, a difference of −1.3 pts [−7.1 to +2.5]. Neuroplex wins 6 questions, loses 4 and ties 8.
- **Speed and cost:** 44% faster and 10% cheaper.
- **Hallucinations:** 0.3% vs 0.4%.

The remaining gap comes from one impact question about `get_exchange_rate`, which has many callers, including JavaScript that calls it by its dotted name. In 4 turns Neuroplex listed only some of them, while Graphify found them all. This was found on a held-out question, so it was not fixed in this run. It is the next improvement to validate on new questions.

## Building the graphs

| | Graphify 0.9.125 | Neuroplex |
|---|---|---|
| Build time | 853 s | **184 s** |
| LLM tokens | 1.31M input + 35k output | **0** |
| On disk | 128 MB | **36 MB** |

## Caveats

- **Ceiling effect:** Opus answers these questions almost perfectly with grep and file reads alone (100% coverage). Graphify's published benchmark used harder questions (baseline 70.8%), but those questions were never published, so their result cannot be checked or repeated.
- **No AI enrichment:** Neuroplex ran on its structural scan alone. Its AI summaries, concepts and flows were not built for ERPNext.
- **Shared comparison runs:** the Graphify and baseline runs are shared between the v3 and v4 tables. The `opus-v4` and `sonnet-v4` folders contain copies of them, so each report can be regenerated on its own.
- **Usage limits:** runs were spread over several subscription windows. No run was recorded from a failed call.
