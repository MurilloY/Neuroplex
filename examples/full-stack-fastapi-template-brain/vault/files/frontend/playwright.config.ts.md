---
id: "file:frontend/playwright.config.ts"
type: "file"
path: "frontend/playwright.config.ts"
tags:
  - "neuroplex/file"
aliases:
  - "playwright.config.ts"
---

# frontend/playwright.config.ts

Playwright configuration: base URL from `PLAYWRIGHT_BASE_URL` (default `http://localhost:5173`), a `setup` project for login followed by a Chromium project reusing its storage state, CI retries/single worker, and auto-starting `bun run dev` when no external base URL is given.

## Relationships

### Part of

- [[modules/frontend|frontend]]

### Uses

- Imports: [[packages/@playwright/test|@playwright/test]], [[packages/dotenv|dotenv]]

### Concepts

- [[concepts/automated-testing|Automated testing]]
