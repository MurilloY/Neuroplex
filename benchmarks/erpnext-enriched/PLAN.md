# Plan: does AI enrichment help on ERPNext?

This plan was committed **before** the enrichment run and before any question was answered with the enriched brain.

## Why

Every Neuroplex number in the ERPNext benchmarks so far comes from the structural scan alone (`neuroplex scan`, no LLM tokens). Neuroplex can also add AI-written summaries, tags, concepts and flows (`neuroplex tasks`). This run measures what that adds.

## What is enriched

Enriching all of ERPNext takes about 1,300 module tasks. This run enriches a slice, chosen by top-level module before looking at any answer:

- **Modules:** every module task under `erpnext/stock` and `erpnext/accounts`, 584 tasks covering 14,611 files and symbols. These are ERPNext's two largest business modules, and all 12 questions involve at least one of them.
- **Then:** the project, concepts and flows tasks, once each. They are built from the module summaries, so they reflect the slice.

The rest of the brain stays as the scan left it. The starting point is a copy of the v5 brain used for the [harder questions](../erpnext-hard/RESULTS.md), at the same ERPNext commit (`8e29835`).

Each task is done by Sonnet 5.5 through `claude -p`:

- It gets the task JSON and read-only tools (Read, Grep, Glob).
- It returns the result JSON, which is stored with `neuroplex write`.
- Neuroplex itself is unchanged. The scan, `ask` and the MCP tools are the v5 build.

The driver is [benchmarks/enrich.mjs](../enrich.mjs). Before this plan was committed, a pilot of 4 tasks checked it: each covered every target, at $0.04 to $0.40 per task. The enrichment's one-time cost is recorded: time, API-equivalent cost and failed tasks.

## Questions and runs

- **Questions:** the 12 questions of the harder ERPNext set, with the same gold facts. [questions.json](questions.json) is a copy, with the new mode added.
- **New runs:** 12 questions × 3 runs with the enriched brain, using the same setup as the harder set:
  - Opus 5.5 with at most 14 turns;
  - the same system prompt and the same guidance.
- **Reused runs:** the baseline and scan-only runs are copied from [erpnext-hard/opus](../erpnext-hard/opus).
- **Grading:** the same Opus 5.5 judge, Sonnet 5.5 as second judge, and the same hallucination check.

## How to read it

This is an **ablation, not a new held-out test**. The scan-only results on these questions are already published, and they sit near the ceiling: 99% coverage with the scan alone. The questions did not shape the enrichment, and Neuroplex's code was not changed. Still, a coverage gain has little room to show here.

What is compared, enriched against scan-only:

1. **Coverage:** not lower. The paired difference is reported with its 95% interval.
2. **Efficiency:** time, tool turns and cost per answer. Summaries could let the agent read less code, or they could add tokens to every response.
3. **Hallucinated citations:** not higher.

Enrichment pays off on this set if coverage is not lower and time or cost per answer drops. The enrichment's one-time cost is reported next to it, so the break-even point can be read.

The enriched brain is then reused in the next pre-registered set, which uses a tighter budget, so there is room for an accuracy difference.

## Changes made during the run

- **Usage limits.** The enrichment and the runs paused at the subscription's 5-hour limits and on a break of four days, and resumed where they stopped. No task or run was recorded from a failed call.
- **Driver fix (8 Dec 2026).** Two module tasks returned an id that is not in the task, or an empty summary, and `neuroplex write` rejected their whole result. The driver now drops those entries before writing. Both tasks were then redone. This changed no question run.
- **Task count.** A module task whose answer missed some of its targets comes back with only those targets, so 608 module tasks were done for the 584 planned.
