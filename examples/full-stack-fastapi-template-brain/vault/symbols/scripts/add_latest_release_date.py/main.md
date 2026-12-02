---
id: "symbol:scripts/add_latest_release_date.py#main"
type: "symbol"
kind: "function"
path: "scripts/add_latest_release_date.py"
lines: "11-36"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "main"
---

# main

**function** · lines 11-36 · in [[files/scripts/add_latest_release_date.py.md|scripts/add_latest_release_date.py]]

Finds the first `## X.Y.Z` header; exits 0 if it already has a date, otherwise rewrites it as `## X.Y.Z (YYYY-MM-DD)`; exits 1 if no release header exists.

## Relationships

### Part of

- [[files/scripts/add_latest_release_date.py.md|scripts/add_latest_release_date.py]]
