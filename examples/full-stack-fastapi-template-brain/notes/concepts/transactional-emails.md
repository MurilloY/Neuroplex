# Transactional emails

Emails (new account, password reset, test) are designed in React with react-email, exported to static HTML containing Jinja2 placeholders, rendered by the backend and sent over SMTP only when SMTP settings are present; Mailpit captures them locally and in e2e tests.

## Where it lives

- `packages/react-email/emails`: Source of the three transactional emails the backend sends: new account, password reset and test email. They are React components whose props default to Jinja2 placeholders (`{{ project_name }}`, `{{ link }}`...), so `bun run export` produces static HTML into `backend/app/email-templates`, which `app/utils.py` then fills with Jinja2 at send time.
- `packages/react-email/ui`: Shared building blocks for the transactional email templates, written with `@react-email/components` and inline styles (teal brand color) so they render consistently in mail clients: the page `Layout`, heading, CTA button, link and a callout for labeled values.
- `send_email` (backend/app/utils.py): Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must check it (or accept a failure) when SMTP is not configured.
- `render_email_template` (backend/app/utils.py): Reads an HTML file from `app/email-templates` (compiled from the react-email package) and renders it with Jinja2 using the given context.
- `generate_new_account_email` (backend/app/utils.py): Builds the welcome email sent when an admin creates a user, including the username, the plain password chosen by the admin and a link to the frontend (`new_account.html`).
- `generate_test_email` (backend/app/utils.py): Builds the subject and HTML for the superuser-triggered test email from `test_email.html`.
- `Settings.emails_enabled` (backend/app/core/config.py): Computed flag that is True only when both `SMTP_HOST` and `EMAILS_FROM_EMAIL` are set; `send_email` asserts it and user creation checks it before sending the new-account email.
- `test_email` (backend/app/api/routes/utils.py): POST `/utils/test-email/?email_to=` (superuser only, status 201): renders and sends the test email template to check the SMTP configuration.
- `Layout` (packages/react-email/ui/Layout.tsx): Wraps email content in `Html`/`Head`/`Body` with the given `title` and optional inbox `preview`, shows `project_name` in an uppercase brand header and a "(c) <year> <project_name>. All rights reserved." footer.
- `waitForEmailHtml` (frontend/tests/utils/mailpit.ts): Searches `MAILPIT_HOST/api/v1/search` every 100 ms until a message matches `query`, then returns its HTML from `/view/<ID>.html`; throws on timeout (default 5 s) or if the HTML cannot be fetched.
