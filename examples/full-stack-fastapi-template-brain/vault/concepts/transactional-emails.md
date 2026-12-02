---
id: "concept:transactional-emails"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Transactional emails"
---

# Transactional emails

Emails (new account, password reset, test) are designed in React with react-email, exported to static HTML containing Jinja2 placeholders, rendered by the backend and sent over SMTP only when SMTP settings are present; Mailpit captures them locally and in e2e tests.

## Relationships

### Members

- [[modules/packages/react-email/emails|packages/react-email/emails]]: Source of the three transactional emails the backend sends: new account, password reset and test email. They are React components whose props default to Jinja2…
- [[modules/packages/react-email/ui|packages/react-email/ui]]: Shared building blocks for the transactional email templates, written with `@react-email/components` and inline styles (teal brand color) so they render consis…
- [[symbols/backend/app/api/routes/utils.py/test_email|test_email]]: POST `/utils/test-email/?email_to=` (superuser only, status 201): renders and sends the test email template to check the SMTP configuration.
- [[symbols/backend/app/core/config.py/Settings.emails_enabled.md|Settings.emails_enabled]]: Computed flag that is True only when both `SMTP_HOST` and `EMAILS_FROM_EMAIL` are set; `send_email` asserts it and user creation checks it before sending the n…
- [[symbols/backend/app/utils.py/generate_new_account_email|generate_new_account_email]]: Builds the welcome email sent when an admin creates a user, including the username, the plain password chosen by the admin and a link to the frontend (`new_acc…
- [[symbols/backend/app/utils.py/generate_test_email|generate_test_email]]: Builds the subject and HTML for the superuser-triggered test email from `test_email.html`.
- [[symbols/backend/app/utils.py/render_email_template|render_email_template]]: Reads an HTML file from `app/email-templates` (compiled from the react-email package) and renders it with Jinja2 using the given context.
- [[symbols/backend/app/utils.py/send_email|send_email]]: Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must chec…
- [[symbols/frontend/tests/utils/mailpit.ts/waitForEmailHtml|waitForEmailHtml]]: Searches `MAILPIT_HOST/api/v1/search` every 100 ms until a message matches `query`, then returns its HTML from `/view/<ID>.html`; throws on timeout (default 5…
- [[symbols/packages/react-email/ui/Layout.tsx/Layout|Layout]]: Wraps email content in `Html`/`Head`/`Body` with the given `title` and optional inbox `preview`, shows `project_name` in an uppercase brand header and a "(c) <…
