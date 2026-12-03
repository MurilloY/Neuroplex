# Plan: Neuroplex vs Graphify on ERPNext

This plan is written and committed **before any run**, so the questions, the gold facts and the win criteria cannot be tuned to the results afterwards.

## What Graphify measured, and what we do differently

Graphify's code benchmark ([BENCHMARKS.md](https://github.com/Graphify-Labs/graphify/blob/v8/BENCHMARKS.md)):

- **Repository:** ERPNext, about 1M lines of code.
- **Agent:** Claude Opus 4.8, at most 14 turns. It has grep/read/list plus one code-intelligence tool.
- **Questions:** 6 graded questions. Answers are scored by key-fact coverage, `(covered + 0.5 × partial) / total`, using an LLM judge that quotes the answer.
- **Result:** 70.8% coverage for the grep/read baseline and 82.0% with Graphify, at about 140K tokens per query.
- **Not published:** the questions, the gold facts and the `crosstool/` harness. Neither result can be reproduced.

| | Graphify | This plan |
|---|---|---|
| Questions | 6, not published | **30, published with their gold facts** |
| Repetitions | not stated | **3 per question and mode** (variance is reported) |
| Systems compared | baseline vs Graphify | **baseline vs Graphify vs Neuroplex**, same harness |
| Grading | 1 LLM judge (validated against a second judge) | **LLM judge with partial credit and quotes, a second judge, Cohen's κ, plus the deterministic string match we already use** |
| Wrong answers | not measured | **Hallucinated references**: cited files or symbols that do not exist |
| Cost and speed | tokens only | **Time, turns, tokens and cost per answer, plus the one-time build time and cost** |
| Statistics | point estimates | **95% bootstrap confidence intervals and a paired test** |
| Overfitting | n/a | **Questions are split into dev and held-out sets. Improvements are tuned on dev only.** |

## Setup

- **Repository:** [frappe/erpnext](https://github.com/frappe/erpnext) `develop` at `8e29835` (2 Dec 2026), recorded in `questions.json`.
- **Agent:** `claude -p`, headless. Same model, same system prompt and `--max-turns 14` in every mode.
  - Pilot and dev-set iterations use Sonnet 5.5 (`claude-sonnet-5-5`).
  - The final held-out run uses Opus 5.5 (`claude-opus-5-5`, the same model class as Graphify's Opus 4.8) and is repeated with Sonnet 5.5.
  - Judges: Opus 5.5 (primary) and Sonnet 5.5 (second, for agreement).
- **Tools:** every mode gets the same read-only floor (Read, Grep, Glob, `ls`, `find`) plus one code-intelligence tool:

| Mode | Extra tool | Build |
|---|---|---|
| `baseline` | none | none |
| `graphify` | `graphify` CLI (`query`, `path`, `explain`, …) with exactly what `graphify claude install` writes: its CLAUDE.md section (passed as system prompt) and its PreToolUse hooks (passed with `--settings`) | `graphify extract --code-only` (AST only, no LLM, as in Graphify's benchmark), then `cluster-only` and community names from Claude |
| `neuroplex` (`guided`) | Neuroplex MCP with the guidance `neuroplex connect` writes | `neuroplex scan` only, **no AI enrichment** |

Both graphs are built without paying for an LLM pass over the code, the like-for-like setting. Enriching all of ERPNext with AI would be about 1,300 tasks, too much for this run; it can be measured later.

- **Isolation:**
  - Nothing is installed globally. Graphify's output is built outside the checkout and linked in as `graphify-out/` only during `graphify` runs, so other modes cannot read it.
  - `--setting-sources ''` and `--strict-mcp-config` are used as today.

## Questions (30)

There are 5 questions in each of 6 kinds. Graphify did not publish which kinds of question it asked, so these cover the tasks a developer brings to an assistant in a large codebase:

| Kind | Example shape |
|---|---|
| Locate | Where is X implemented / validated / configured? |
| Flow | What happens, step by step, when a Sales Invoice is submitted? |
| Impact | What breaks if I change `get_item_details`? |
| Relationship | How does `Stock Entry` end up writing the stock ledger? |
| Architecture | How are accounting dimensions applied across doctypes? |
| Change | Where would I add a new field that must flow from Quotation to Sales Invoice? |

Rules for writing questions and gold facts:

1. They are written by reading ERPNext's code, never from Neuroplex's or Graphify's output.
2. Each gold fact is atomic: a file, a function, a doctype or a hook, with acceptable spellings. Each question has 3 to 7 facts.
3. A separate reviewer re-checks every fact against the pinned commit, and facts that cannot be verified are dropped.
4. There must be questions where plain grep is the natural tool. The set should not only favor graphs.
5. A seeded random split, stratified by kind, puts 12 questions in **dev** (2 per kind) and 18 in **held-out** (3 per kind). It is committed with the questions.

## Grading

1. **LLM judge (Graphify's metric).** For each gold fact the judge returns covered, partial or missing, with a verbatim quote from the answer. Coverage is `(covered + 0.5 × partial) / total`.
   - The judge does not see which mode produced the answer. Tool names are stripped from the answer first.
2. **Second judge.** A different model grades every answer again. We report agreement and Cohen's κ, and disagreements are audited by hand.
3. **String match.** The deterministic metric of the FastAPI benchmark, kept as a cross-check.
4. **Hallucinations.** Every file path and `module.function` cited in an answer is checked against the pinned checkout. We report the share of citations that do not exist.

## Metrics and reporting

- **Answer metrics:** coverage, hallucination rate, time, turns, input and output tokens, and cost. These are reported per mode, per kind and per question, with 95% bootstrap intervals.
- **Paired comparison:** the same question is run in both modes, and a bootstrap test is applied to the per-question difference.
- **Build metrics:** the one-time build of each tool, with wall time, LLM cost and graph size.
- **Outputs:** everything is written to `benchmarks/erpnext/RESULTS.md`, and the raw runs are committed.

## Win criteria (fixed now)

On the **held-out** set, with the main model, Neuroplex wins when:

1. Its coverage is higher than Graphify's, and the paired 95% interval of the difference is above zero.
2. Its hallucination rate is not higher than Graphify's.
3. Its cost per answer is not more than 10% higher than Graphify's.


## Phases

| # | Phase | Output |
|---|---|---|
| 0 | Setup: pin and clone ERPNext, install `uv` + `graphifyy` in an isolated tool environment, build both graphs and record the build metrics | build table |
| 1 | Questions and gold facts, independent review, dev/held-out split; this plan and `questions.json` are committed **before any run** | `questions.json` |
| 2 | Harness: `graphify` mode, tool-call logging, `--max-turns`, `judge.mjs` (two judges, κ), hallucination checker, bootstrap intervals in `report.mjs` | code + tests |
| 3 | Pilot: 3 questions × 1 run × 3 modes to check that every mode really uses its tool and that the judge is sane | go/no-go |
| 4 | Full run with Sonnet: 30 × 3 × 3 = 270 runs | raw results |
| 5 | Improvement loop on **dev only**: read where Neuroplex lost facts, fix the brain or tools, rerun dev; held-out is rerun only for a release candidate | PRs |
| 6 | Final held-out run with Opus (18 × 3 × 3 = 162 runs) and publish `RESULTS.md` and a README section | results |

## Cost and time estimate

At about 140K input tokens per answer (Graphify's figure on this repo), one run costs roughly $0.15 to $0.50 on Opus, depending on caching.

- On a subscription, runs use the plan's usage limits rather than being billed; the figures are API-equivalent. The runner stops cleanly at a usage limit and resumes.
- Judging adds about 10%.
- Each dev-only loop is 10 × 3 × 2 = 60 runs.
- Neuroplex's AI enrichment of ERPNext is a one-time cost, measured in phase 0.

## Changes made during the run

Recorded here so the final numbers can be read against the plan:

- **Neuroplex version.** The improvement loop (phase 5) ran before the full runs finished. It used only the 12 dev questions; held-out answers were never looked at. Both final runs (Opus on held-out, Sonnet on all 30) therefore use the improved build: graph-ranked `ask`, plus Python config tables linked to code. The first 25 Sonnet runs of the published 0.8 are kept apart in `sonnet-v080/` as a "before" reference.
- **Usage limits.** Runs stop at the subscription's 5-hour limit and resume afterwards, which spreads them over several windows. No run was recorded from a failed call.
- **Order.** The Opus held-out run, which decides the result, runs first and the Sonnet repeat runs second. Both use their own ERPNext checkout at the same commit, so Graphify's `graphify-out/` link of one run cannot appear in the other.
- **Release candidate (v4).** After the Sonnet run showed Neuroplex answering too early, `ask` and the guidance were improved on the dev questions only (`dev-v4`), and the held-out questions were rerun once for Neuroplex with both models (`opus-v4`, `sonnet-v4`). The Graphify and baseline runs were not repeated; their files are copied into those folders so each report stands alone. The v3 Opus run stays the pre-registered decision.
- **Judge harness.** The first judge attempt failed before writing anything: on Windows, long answers exceeded the command-line limit. The prompt now goes through stdin. No verdict was affected.
