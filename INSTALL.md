# Installing Neuroplex (instructions for AI assistants)

> **You are an AI assistant** and a user sent you this repository so you can give their project a Neuroplex brain. Follow these steps. Tell the user what you are about to do in one line per step, and **ask before anything that changes their global setup** (steps 2 and 5).

Neuroplex turns a codebase into a knowledge graph (the *brain*), stored in a separate folder next to the project and served back to AI assistants over MCP. The `neuroplex` CLI does the parsing; you add the understanding (summaries, concepts, flows) by reading the code.

## 1. Check the requirements

- **Node.js 20 or newer:** `node --version`. If it is missing or older, stop and ask the user to install it from https://nodejs.org.
- **The project:** usually the current working directory. If that is unclear, ask which project to map.
- **CLI version:** `npx -y neuroplex@latest --version` must print `0.1.0` or newer. Call this command `$NP` from now on; `neuroplex` also works if it is installed globally.

## 2. Install the skills (Claude Code)

The `/neuroplex` and `/neuroplex-update` skills hold the full workflow. Ask the user where to install them:

- **For all their projects** (default):

  ```bash
  $NP install
  ```

  This copies the skills into `~/.claude/skills`.

- **For this project only**:

  ```bash
  $NP install --scope project
  ```

  This puts them in `.claude/skills` inside the project.

**Other assistants** (Cursor, Copilot, Codex…) skip this step: read [`skills/neuroplex/SKILL.md`](skills/neuroplex/SKILL.md) from this repository and follow it directly in step 4.

## 3. Scan the project

```bash
$NP scan <project> --brain <project>/../<project-folder>-brain
```

The brain folder defaults to a sibling named `<project-folder>-brain`; use another location if the user asked for one. Steps 2 and 3 can also be done in one go with `$NP init <project>`.

## 4. Build the brain

Run the **`/neuroplex`** skill. Other assistants follow `skills/neuroplex/SKILL.md`. It walks you through:

1. **The enrichment loop:** `$NP tasks` → read the code → `$NP write`. This is where you write summaries, concepts and flows.
2. **Building the brain repository:** `$NP build --git`.
3. **Connecting it** over MCP.

On a large project, check in with the user after about 20 tasks. The brain is useful even before enrichment is finished.

## 5. Connect it (ask first)

```bash
$NP connect --brain <brain>                    # just this user, every project
$NP connect --brain <brain> --scope project    # whole team, via the project's .mcp.json
```

From the next session on, the assistant can call `overview`, `search`, `explain`, `impact` and `path` on the project.

## 6. Keeping it fresh

After the code changes, run **`/neuroplex-update`** (or `$NP scan` followed by the enrichment loop). Only changed code is re-summarized. The MCP server picks up the new brain without a restart.
