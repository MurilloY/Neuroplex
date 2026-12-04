# Plan: Neuroplex on ERPNext

This plan was written and committed **before any run**, so the questions, the gold facts and the win criteria could not be tuned to the results afterwards.

> **Note (4 Dec 2026):** the plan as first committed also compared a third-party code-graph tool. That comparison was later removed from this repository, together with its runs. The original plan and all its results are in the git history.

## What this benchmark does

- **Questions:** 30 questions with gold facts, all published.
- **Repetitions:** 3 runs per question and mode, so variance is reported.
- **Modes:** Claude Code without any tool, and Claude Code with Neuroplex, in the same harness.
- **Grading:**
  - an LLM judge with partial credit and quotes;
  - a second judge, with Cohen's κ for agreement;
  - the deterministic string match we already use.
- **Wrong answers:** hallucinated references, meaning cited files or symbols that do not exist.
- **Cost and speed:** time, turns, tokens and cost per answer, plus the one-time build time and cost.
- **Statistics:** 95% bootstrap confidence intervals and a paired test.
- **Overfitting:** the questions are split into dev and held-out sets, and improvements are tuned on dev only.

## Setup

- **Repository:** [frappe/erpnext](https://github.com/frappe/erpnext) `develop` at `8e29835` (2 Dec 2026), recorded in `questions.json`.
- **Agent:** `claude -p`, headless. Every mode gets the same model, the same system prompt and `--max-turns 14`.
  - Pilot and dev-set iterations use Sonnet 5.5 (`claude-sonnet-5-5`).
  - The final held-out run uses Opus 5.5 (`claude-opus-5-5`) and is repeated with Sonnet 5.5.
  - Judges: Opus 5.5 (primary) and Sonnet 5.5 (second, for agreement).
- **Tools:** every mode gets the same read-only floor (Read, Grep, Glob, `ls`, `find`):

| Mode | Extra tool | Build |
|---|---|---|
| `baseline` | none | none |
| `neuroplex` (`guided`) | Neuroplex MCP with the guidance `neuroplex connect` writes | `neuroplex scan` only, **no AI enrichment** |

- **Isolation:** nothing is installed globally. `--setting-sources ''` and `--strict-mcp-config` are used.

## Questions (30)

There are 5 questions in each of 6 kinds. They cover the tasks a developer brings to an assistant in a large codebase:

| Kind | Example shape |
|---|---|
| Locate | Where is X implemented / validated / configured? |
| Flow | What happens, step by step, when a Sales Invoice is submitted? |
| Impact | What breaks if I change `get_item_details`? |
| Relationship | How does `Stock Entry` end up writing the stock ledger? |
| Architecture | How are accounting dimensions applied across doctypes? |
| Change | Where would I add a new field that must flow from Quotation to Sales Invoice? |

Rules for writing questions and gold facts:

1. Questions and facts are written by reading ERPNext's code, never from Neuroplex's output.
2. Each gold fact is atomic: a file, a function, a doctype or a hook, with acceptable spellings. Each question has 3 to 7 facts.
3. A separate reviewer re-checks every fact against the pinned commit. Facts that cannot be verified are dropped.
4. Some questions must have plain grep as their natural tool. The set should not only favor graphs.
5. A seeded random split, stratified by kind, puts 12 questions in **dev** (2 per kind) and 18 in **held-out** (3 per kind). The split is committed with the questions.

## Grading

1. **LLM judge.** For each gold fact, the judge returns covered, partial or missing, with a verbatim quote from the answer. Coverage is `(covered + 0.5 × partial) / total`. The judge does not see which mode produced the answer, because tool names are masked first.
2. **Second judge.** A different model grades every answer again. We report agreement and Cohen's κ.
3. **String match.** The deterministic metric of the FastAPI benchmark, kept as a cross-check.
4. **Hallucinations.** Every file path and `module.function` cited in an answer is checked against the pinned checkout. We report the share of citations that do not exist.

## Win criteria

The criteria fixed before the run compared Neuroplex with the removed third-party tool. Here the same three criteria are applied to working without a tool. On the **held-out** set with the main model, Neuroplex wins when:

1. its coverage is higher, with the paired 95% interval of the difference above zero;
2. its hallucination rate is not higher;
3. its cost per answer is not more than 10% higher.

## Phases

| # | Phase | Output |
|---|---|---|
| 0 | Setup: pin and clone ERPNext, build the brain, record the build metrics | build table |
| 1 | Questions and gold facts, independent review, dev/held-out split, committed **before any run** | `questions.json` |
| 2 | Harness: tool-call logging, `--max-turns`, `judge.mjs` (two judges, κ), hallucination checker, bootstrap intervals in `report.mjs` | code |
| 3 | Pilot: 3 questions × 1 run per mode, to check that Neuroplex is really used and that the judge is sane | go/no-go |
| 4 | Full run with Sonnet on all 30 questions | raw results |
| 5 | Improvement loop on **dev only**. Held-out is rerun only for a release candidate | PRs |
| 6 | Final held-out run with Opus, then publish `RESULTS.md` and a README section | results |

## Changes made during the run

Recorded here so the final numbers can be read against the plan:

- **Neuroplex version.** The improvement loop (phase 5) ran before the full runs finished. It used only the 12 dev questions, and held-out answers were never looked at. Both final runs (Opus on held-out, Sonnet on all 30) use the improved build: graph-ranked `ask`, plus Python config tables linked to code. The first 25 Sonnet runs of the published 0.8 are kept apart in `sonnet-v080/` as a "before" reference.
- **Usage limits.** Runs stop at the subscription's 5-hour limit and resume afterwards, so they are spread over several windows. No run was recorded from a failed call.
- **Order.** The Opus held-out run, which decides the result, ran first, and the Sonnet repeat second.
- **Release candidate (v4).** The Sonnet run showed Neuroplex answering too early. `ask` and the guidance were improved on the dev questions only (`dev-v4`), and the held-out questions were rerun once for Neuroplex with both models (`opus-v4`, `sonnet-v4`). The baseline runs were not repeated; their files are copied into those folders so each report stands alone. The v3 Opus run stays the pre-registered decision.
- **Judge harness.** The first judge attempt failed before writing anything: on Windows, long answers exceeded the command-line limit. The prompt now goes through stdin. No verdict was affected.
- **Citation checker (4 Dec 2026).** Shortened citations such as `buying/.../services/status.py` used to count as hallucinated even when such a file exists. The checker now accepts a shortened path or name when a real one fits it. All reports were regenerated, for every mode alike.
