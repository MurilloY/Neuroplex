---
name: neuroplex-update
description: Refresh an existing Neuroplex brain after the code changed - rescan the project, then rewrite only the stale or missing AI knowledge. Use when the user asks to update or refresh the brain, or runs /neuroplex-update.
---

# Neuroplex: refresh the brain

The project already has a brain (a folder with `neuroplex.json`, by default `../<project-folder>-brain`). Bring it up to date with the current code, spending effort only where the code changed.

Use the same CLI as `/neuroplex` (`neuroplex`, or `npx -y neuroplex@latest`, version 0.1.0 or newer), called `$NP` below.

1. **Check how far behind it is:**

   ```bash
   $NP status --brain <brain>
   ```

   If it is up to date and no tasks are pending, say so and stop.

2. **Rescan:**

   ```bash
   $NP update --brain <brain>
   ```

   `update` rescans this machine's checkout of the project (uncommitted changes included) and rebuilds the brain files. Existing summaries, notes, concepts and flows are kept; nodes whose code changed are flagged `stale`, and new code shows up as missing summaries. To follow the remote's tracked branch instead (what auto-sync does), use `$NP sync --brain <brain>`.

3. **Enrich only what changed:** run the loop from `/neuroplex` step 3 (`$NP tasks` → read the code → `$NP write`) until `phase` is `null`. Tasks only include stale or missing nodes, so this is usually short.
   - If many modules changed, the concepts and flows may be outdated too. Offer to refresh them with `$NP tasks --brain <brain> --phase concepts` (and `--phase flows`). A result for those tasks replaces the old set.

4. **Rebuild and commit:**

   ```bash
   $NP build --brain <brain> --git
   ```

5. **Report** in one or two lines: what changed (nodes added/removed, summaries rewritten) and the new indexed commit. A running `neuroplex serve` picks up the new brain automatically, so no restart is needed.
