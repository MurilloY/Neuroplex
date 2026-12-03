# Plan: harder ERPNext questions

This plan and [questions.json](questions.json) are committed **before** the improvements they will test and before any run.

## Why

In the [first ERPNext benchmark](../erpnext/RESULTS.md), Opus answered almost every fact with plain grep and file reads (100% coverage). With coverage at the ceiling, the questions could not separate the tools on accuracy.

## Questions

There are 12 questions, 2 per kind, and all of them are held-out. They were written by reading ERPNext at the same commit (`8e29835`) with grep and file reads only, never from Neuroplex's or Graphify's output.

Each question has 7 gold facts. Every fact was checked against the checkout, both that the name exists and that the relationship it stands for is real.

The questions aim at what is hard to find by searching for one name:

- **Impact that spans layers:** callers reached through inherited controllers, and Python functions called from JavaScript by their dotted name.
- **Flows with indirection:** a purpose-to-class map, service objects, and ledger documents whose own hooks do the update.
- **Enforcement spread out:** checks split across settings, `hooks.py` doc events and validators.

## What changes before the run

Neuroplex is improved using only the 30 questions of the first benchmark. In particular, the impact question it lost there will be used as a development case. These 12 questions are run once, with the improved build frozen first.

## Setup, grading and win criteria

They are the same as in the [first plan](../erpnext/PLAN.md):

- **Setup:** Opus 5.5 with at most 14 turns, the same graphs (Graphify labelled, Neuroplex scan only), and 3 runs per question and mode.
- **Grading:** an Opus 5.5 judge, a Sonnet 5.5 second judge, and checks for hallucinated citations.
- **Win criteria:**
  - higher coverage than Graphify, with the paired 95% interval above zero;
  - a hallucination rate that is not higher;
  - a cost per answer at most 10% higher.
