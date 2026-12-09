# Results: AI enrichment on ERPNext

The method was fixed in advance in [PLAN.md](PLAN.md). Every number below comes from [RESULTS-opus.md](RESULTS-opus.md), which is generated from the raw runs and judge verdicts in [opus/](opus/), and from the enrichment log in [enrichment/log.jsonl](enrichment/log.jsonl).

## Short version

On the 12 harder ERPNext questions, AI enrichment **did not make answers better**. Neuroplex with the structural scan alone did slightly better.

- **Accuracy:**
  - Coverage was 97% with the enriched brain, against 99% with the scan alone. The difference is −1.4 pts [95% CI −3.0 to +0.0].
  - The enriched brain lost 3 questions, tied 9 and won none.
  - It still beat working without a tool (95%), by less than the scan alone.
- **Cost per answer:** about the same, $0.342 against $0.335.
- **Hallucinated citations:** 0.2%, against 0.3%.
- **Speed:** answers took 34.5 s against 43.0 s. This is **not** evidence that enrichment is faster (see [Time](#time)).
- **Enrichment cost:** 611 tasks, $80 API-equivalent and 3.8 hours of model time, for 14,684 summaries.

The pre-registered test is not met: it asked for coverage that is not lower, and coverage is 1.4 pts lower. That gap is small and its interval touches zero, but no measure points the other way. On this set, the free structural scan is the better deal. We found the cause and fixed it; see [What we did about it](#what-we-did-about-it).

## Results, Opus 5.5

12 questions × 3 runs per mode, judged by Opus 5.5 with Sonnet 5.5 as second judge. The judges agree on 98% of 756 fact verdicts, with Cohen's κ = 0.79. The runs without a tool and with the scan alone are the ones published in the [harder set](../erpnext-hard/RESULTS.md).

| | Without tool | Neuroplex, scan only | Neuroplex, enriched |
|---|---|---|---|
| Answer coverage (LLM judge) | 95% | **99%** | 97% |
| Gold facts named (string match) | 94% | **98%** | 97% |
| Hallucinated citations | 0.4% | 0.3% | **0.2%** |
| Ran out of turns | 3% | 0% | 0% |
| Used its tool | n/a | 92% | 94% |
| Tool turns | 13.2 | **11.9** | 12.2 |
| Output tokens | 4,077 | 3,834 | **3,753** |
| Cost per answer (API-equivalent) | $0.348 | **$0.335** | $0.342 |
| Time to answer | 41.3 s | 43.0 s | 34.5 s |

## Where the enriched brain lost

Each of the 3 lost questions comes down to one implementation detail that the enriched runs left out in all 3 runs:

| Question | Fact left out | Scan-only runs that left it out |
|---|---|---|
| Serial and Batch Bundles across stock transactions | `update_batch_qty` in `batch_qty.py` | 2 of 3 |
| Adding a new Stock Entry purpose | `QI_INCOMING_PURPOSES` in the quality inspection service | 1 of 3 |
| Material Transfer for Manufacture updating the Work Order | the `purpose_map` that picks the Stock Entry class | 1 of 3 |

The other 9 questions tie.

Our reading, which these runs do not prove: the summaries give the agent a confident overview of a module, and it answers from that overview a little more often instead of reading the code that holds a detail like a lookup table or a constant. The scan-only brain points at the code, and the code holds these details.

## Time

Enriched answers took 8.5 s less, but the work was the same:

- **Tool turns:** 12.2 against 11.9.
- **Output tokens:** 3,753 against 3,834.
- **Input tokens:** 320k in both.

The enriched runs were made several days after the others. The same model did the same amount of work in less time, which points to faster service that day, not to the brain. A fair speed comparison would need both modes run in the same session, interleaved.

## What enrichment cost

| | Enrichment of `erpnext/stock` and `erpnext/accounts` |
|---|---|
| Tasks | 608 module tasks, then 1 project, 1 concepts and 1 flows task |
| Summaries written | 14,684 |
| Model | Sonnet 5.5, through `claude -p` with read-only tools |
| Model time | 3.8 hours (about 1 hour wall-clock with 4 tasks at a time, spread over several usage windows) |
| Cost (API-equivalent) | $80.27, including $1.56 of attempts that failed and were redone |
| Tasks that never succeeded | none |

There are more module tasks than the 584 planned because a task whose answer missed some of its targets comes back with only those targets.

## What this means

- **Keep the default as is:** the free structural scan. It gave the best coverage on both ERPNext sets, at zero build cost.
- **Enrichment is not a quality upgrade for agents:** on questions answered by an agent that reads code, summaries did not add accuracy and may have taken away a little.
- **Where it can still help:** reading a brain without an agent, in the Obsidian vault or `neuroplex explain`, where a summary is the answer. This benchmark does not measure that.
- **Next:** the planned set with a tighter budget (a smaller model, fewer turns) will run with both brains. With less room to read code, summaries might matter more. That is the test of whether they ever pay off for agents.

## What we did about it

This section was added after the results above. It is a follow-up, not part of the pre-registered test.

**The cause.** We ran `neuroplex ask` on the 12 questions with both brains, with no model, using [ask-check.mjs](../ask-check.mjs). The enriched brain's flows, concepts and long summaries filled `ask`'s 9,000-character answer, and the code was cut:

- 13 code snippets against 22 with the scan alone;
- 10 of 12 answers cut at the size limit, against 1.

Some of those flows were not about the question: "Submit Purchase Invoice" came up for a question on Stock Entry, through the word "submit". The details the enriched runs left out are the kind that live in code.

**The fix** ([#35](https://github.com/MurilloY/Neuroplex/pull/35)):

- `ask` keeps room for the code and shortens summaries to one sentence;
- it shows only the flows and concepts that are about the question;
- it shows short constants near the relevant code;
- its ranking uses the summaries and covers each part of a question with several parts.

After it, the enriched brain shows 24 code snippets, as many as the scan alone.

We also enriched `erpnext/controllers`, the base classes that buying, selling and stock documents share: 22 tasks, $6.08, 1,218 summaries. Several gold facts live there.

**A short check with the model.** The 12 questions were run again with Opus 5.5, 1 run each, the scan-only and the enriched brain interleaved in one session:

| | Neuroplex, scan only | Neuroplex, enriched |
|---|---|---|
| Answer coverage (LLM judge) | 97.6% | 97.6% |
| Questions won / lost / tied by enriched | | 0 / 0 / 12 |
| Tool turns | 12.3 | **10.9** |
| Cost per answer | $0.353 | **$0.318** |
| Time to answer | 35.5 s | **33.3 s** |

The raw runs and verdicts are in [followup/](followup/).

How to read it:

- This is one run per question. The questions were used to find and fix the problem, so they are no longer held out.
- The enriched brain no longer loses: it ties on coverage with about 10% fewer turns and lower cost.
- Both modes sit near the ceiling here, so this set cannot show an accuracy gain.

The planned set with a tighter budget is where that can show.
