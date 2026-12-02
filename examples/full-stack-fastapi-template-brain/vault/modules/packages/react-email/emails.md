---
id: "module:packages/react-email/emails"
type: "module"
path: "packages/react-email/emails"
tags:
  - "neuroplex/module"
  - "email"
  - "react-email"
  - "templates"
aliases:
  - "emails"
---

# packages/react-email/emails

Source of the three transactional emails the backend sends: new account, password reset and test email. They are React components whose props default to Jinja2 placeholders (`{{ project_name }}`, `{{ link }}`...), so `bun run export` produces static HTML into `backend/app/email-templates`, which `app/utils.py` then fills with Jinja2 at send time.

- Edit the `.tsx` sources, then run the package's `export` script (`email export --outDir ../../backend/app/email-templates`); the backend never runs React.
- Default prop values are literal Jinja2 placeholders, which is the trick that makes the exported HTML a Jinja2 template.
- `bun run dev` (port 3333) previews the templates in the react-email dev server.
- The new-account email contains the plaintext password the admin chose; it is only sent when SMTP is configured (`settings.emails_enabled`).

## Relationships

### Contains

- [[files/packages/react-email/emails/new_account.tsx.md|packages/react-email/emails/new_account.tsx]]
- [[files/packages/react-email/emails/reset_password.tsx.md|packages/react-email/emails/reset_password.tsx]]
- [[files/packages/react-email/emails/test_email.tsx.md|packages/react-email/emails/test_email.tsx]]

### Part of

- [[modules/packages/react-email|packages/react-email]]

### Uses

- Depends on: [[modules/packages/react-email/ui|packages/react-email/ui]]

### Concepts

- [[concepts/transactional-emails|Transactional emails]]
