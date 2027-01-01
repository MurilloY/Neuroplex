---
title: Impact on pull requests
description: See what a change can affect, in the terminal before you commit or as a comment on the pull request.
---

`neuroplex diff` compares your working tree with a branch, finds the functions, classes and routes that changed, and follows the graph backwards from them: the endpoints, code and tests that depend on them.

```bash
neuroplex diff main
```

It needs no brain and no AI: both versions are parsed in memory, and nothing is written to your project. Uncommitted changes are included, so you can run it before committing.

It also warns about code that was **removed but is still used** by something the change did not touch.

## Comment on every pull request

Add `.github/workflows/impact.yml` to your repository:

```yaml
name: Impact
on: pull_request

permissions:
  contents: read
  pull-requests: write

jobs:
  impact:
    runs-on: ubuntu-latest
    steps:
      - uses: MurilloY/Neuroplex@v0.12.0
```

The action keeps a single comment up to date as you push, and stays quiet when nothing outside the change depends on it. Your code is read inside your own workflow and is not sent anywhere.

| Input | Default | What it does |
|---|---|---|
| `project` | `.` | Folder to analyze, for example `backend`. |
| `depth` | `3` | Levels of dependents to follow. |
| `comment` | `true` | `false` writes the report only to the job summary. |
| `token` | the workflow's token | Token that writes the comment. |

**Pull requests from forks** get a read-only token from GitHub, so their report goes to the job summary instead of a comment. Don't switch to `pull_request_target` to work around it: that gives the workflow write access while it handles code from a stranger.

## What it does not see

- Calls decided at run time (reflection, names built from strings).
- Changes outside functions, classes and routes, such as settings and top-level code.
- Other repositories. For those, use [`impact`](/guides/impact/) on a [multi-repo brain](/guides/multi-repo/).
