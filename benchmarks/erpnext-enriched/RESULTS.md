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

The pre-registered test is not met: it asked for coverage that is not lower, and coverage is 1.4 pts lower. That gap is small and its interval touches zero, but no measure points the other way. On this set, the free structural scan is the better deal.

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
