# Plan: harder ERPNext questions

This plan and [questions.json](questions.json) were committed **before** the improvements they test and before any run.

> **Note (4 Dec 2026):** the plan as first committed also compared a third-party code-graph tool. That comparison was later removed from this repository, together with its runs. The original plan and all its results are in the git history.

## Why

In the [first ERPNext benchmark](../erpnext/RESULTS.md), Opus answered almost every fact with plain grep and file reads (100% coverage). With coverage at the ceiling, those questions could not show whether Neuroplex makes answers more accurate.

## Questions

There are 12 questions, 2 per kind, and all of them are held-out. They were written by reading ERPNext at the same commit (`8e29835`) with grep and file reads only, never from Neuroplex's output.

Each question has 7 gold facts. Every fact was checked against the checkout: the name exists, and the relationship it stands for is real.

The questions aim at what is hard to find by searching for one name:

- **Impact that spans layers:** callers reached through inherited controllers, and Python functions called from JavaScript by their dotted name.
- **Flows with indirection:** a purpose-to-class map, service objects, and ledger documents whose own hooks do the update.
- **Enforcement spread out:** checks split across settings, `hooks.py` doc events and validators.

## What changes before the run

Neuroplex is improved using only the 30 questions of the first benchmark. In particular, the impact question it lost there is used as a development case. These 12 questions are run once, after the improved build is frozen.

## Setup, grading and win criteria

They are the same as in the [first plan](../erpnext/PLAN.md):

- **Setup:** Opus 5.5 with at most 14 turns, the Neuroplex brain from the structural scan only, and 3 runs per question and mode.
- **Grading:** an Opus 5.5 judge, a Sonnet 5.5 second judge, and checks for hallucinated citations.
- **Win criteria:** the criteria fixed before the run compared Neuroplex with the removed third-party tool. Applied to working without a tool, they are:
  - higher coverage, with the paired 95% interval above zero;
  - a hallucination rate that is not higher;
  - a cost per answer at most 10% higher.

## Changes made during the run

- **Background commands.** Background shells are now turned off in every mode (`CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`). A backgrounded command that times out makes the agent end with a note about the timeout, and that note would replace its answer. No baseline or Neuroplex run was affected.
- **Usage limits and sleep.** Runs paused for a lost connection and while the machine slept, and resumed afterwards. No run was recorded from a failed call. Time is the duration Claude Code reports, so pauses do not count.
- **Citation checker (4 Dec 2026).** Shortened citations such as `buying/.../services/status.py` used to count as hallucinated even when such a file exists. The checker now accepts a shortened path or name when a real one fits it. The report was regenerated for both modes alike.
