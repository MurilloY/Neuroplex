---
title: Neuroplex Cloud
description: Push a brain once and let every teammate's AI connect to it, without running a server.
---

**Neuroplex Cloud** hosts a brain you built on your machine and serves it over MCP to the people you choose. It is optional: the CLI stays free, local and open source, and you can [host a shared brain yourself](/team/shared-brain/).

:::note
The Cloud is in private beta: signing in needs an invite. [Ask for one](https://neuroplex.dev/#cloud). If a teammate shares a brain with your GitHub account, you can sign in right away.
:::

## Push a brain

You need Neuroplex 0.10.0 or later (`npm install -g neuroplex@latest`) and a [scanned project](/start/quickstart/).

```sh
neuroplex login                          # prints a link: confirm the code there, with GitHub
neuroplex push --brain ../shop-brain     # creates your-login/shop, or updates it
```

Push again whenever you want to update it: the Cloud does not follow your repository by itself.

## Share it and connect

Open the brain on [neuroplex.dev/app](https://neuroplex.dev/app/) and add people by their GitHub username. Each person signs in and connects with their own key:

```sh
neuroplex login
neuroplex connect --cloud your-login/shop
```

This registers the brain in Claude Code. For other MCP clients, print the configuration:

```sh
neuroplex connect --cloud your-login/shop --print
```

The output holds a personal key, so keep it out of git. You can revoke keys and remove people in the dashboard.

## What is uploaded

- **Always:** the graph (names, paths, doc comments, summaries and relationships), the notes and the brain's configuration.
- **Only with `--with-source`:** the code of the brain's files, so `source` and `ask` can show it. Files that may hold secrets, binaries and files over 1 MB are left out, up to 35 MB in total.

`neuroplex push --dry-run` reports what would be uploaded without sending anything. Without the code, `ask` still returns summaries, relationships and locations.

See the [privacy policy](https://neuroplex.dev/privacy/) for how the data is handled.

## From CI

Set `NEUROPLEX_CLOUD_TOKEN` to push without `neuroplex login`. `NEUROPLEX_CLOUD_URL` points the CLI at another server.

## Plans

Free covers 1 brain and 3 people, you included. See [pricing](https://neuroplex.dev/pricing/) for Pro and Team.
