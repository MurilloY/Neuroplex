---
id: "file:deployment.md"
type: "file"
path: "deployment.md"
tags:
  - "neuroplex/file"
aliases:
  - "deployment.md"
---

# deployment.md

Guide to deploying on FastAPI Cloud: create the app with `backend` as application directory, attach PostgreSQL (Neon/Supabase), set required env vars and secrets (`SECRET_KEY`, `FIRST_SUPERUSER_PASSWORD`, `DATABASE_URL`, optional SMTP/Sentry), and use the `deploy.yml` workflow that builds the frontend, migrates the DB and deploys on pushes to `master`.

## Relationships

### Part of

- [[Home|full-stack-fastapi-template]]

### Concepts

- [[concepts/configuration-and-environments|Configuration and environments]]
