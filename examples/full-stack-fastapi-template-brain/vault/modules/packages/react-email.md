---
id: "module:packages/react-email"
type: "module"
path: "packages/react-email"
tags:
  - "neuroplex/module"
  - "email"
  - "templates"
aliases:
  - "react-email"
---

# packages/react-email

Bun workspace package (`emails`) where the transactional email templates are authored in React with react-email: `emails/` has the three templates and `ui/` their shared components. `bun run email:export` from the root renders them to static HTML with Jinja2 placeholders in `backend/app/email-templates`, which the backend fills and sends via SMTP.

## Relationships

### Contains

- [[modules/packages/react-email/emails|packages/react-email/emails]]
- [[modules/packages/react-email/ui|packages/react-email/ui]]

### Part of

- [[modules/packages|packages]]
