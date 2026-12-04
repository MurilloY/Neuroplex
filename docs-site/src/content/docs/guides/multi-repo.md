---
title: One brain, many repos
description: Put frontend and backend in one brain and link HTTP calls to the routes that serve them.
---

Real systems live in several repositories. Add each local checkout to one brain, then scan:

```bash
neuroplex repo add ../shop-backend  --name backend  --brain ../shop-brain
neuroplex repo add ../shop-frontend --name frontend --brain ../shop-brain
neuroplex scan --brain ../shop-brain
```

`--name` is the short name and the repository's top-level folder in the graph. `--system` names the whole system when the brain is created. `neuroplex repo list` and `neuroplex repo remove <name>` manage the list.

## HTTP calls linked to routes

Neuroplex links the frontend's HTTP calls to the backend routes that serve them. `` http.get(`/orders/${id}`) `` in a React service is linked to `[HttpGet("{id}")]` in an ASP.NET controller, so `impact` on the endpoint lists the frontend code that breaks.

See [supported languages](/reference/languages/) for the frameworks and HTTP clients it recognizes.

## Read code from any repository

`source` reads a file or symbol from the brain's copy of the repositories, so your assistant can read backend code while you work in the frontend checkout:

```bash
neuroplex source TicketService.getById --brain ../shop-brain
```
