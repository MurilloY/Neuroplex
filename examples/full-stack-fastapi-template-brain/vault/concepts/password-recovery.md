---
id: "concept:password-recovery"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "Password recovery"
---

# Password recovery

A user who forgot their password requests a reset email; the backend signs a 48-hour JWT containing the email, sends a link to `/reset-password?token=...`, and later verifies the token to store the new password. Responses never reveal whether an email is registered.

## Relationships

### Members

- [[files/frontend/tests/reset-password.spec.ts.md|frontend/tests/reset-password.spec.ts]]: E2E tests of password recovery: the recover page UI, the full flow of requesting a reset, opening the link from the Mailpit email and logging in with the new p…
- [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]]: POST `/password-recovery/{email}`: if a user with that email exists, signs a reset token and sends the reset-password email; always returns the same message so…
- [[symbols/backend/app/api/routes/login.py/recover_password_html_content|recover_password_html_content]]: POST `/password-recovery-html-content/{email}` (superuser only): generates a real reset token and returns the rendered recovery email as HTML instead of sendin…
- [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]: POST `/reset-password/`: verifies the reset JWT in `NewPassword.token`, loads the user by the email inside it, rejects invalid tokens and unknown users (same "…
- [[symbols/backend/app/models.py/NewPassword|NewPassword]]: Reset-password request body: the emailed reset `token` and the `new_password` (8-128 chars).
- [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]]: Signs an HS256 JWT with `SECRET_KEY` whose `sub` is the email, valid from now for `EMAIL_RESET_TOKEN_EXPIRE_HOURS` (48 h by default).
- [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]]: Builds the password-recovery email: a link to `{FRONTEND_HOST}/reset-password?token=...` and the token validity in hours, rendered from `reset_password.html`.
- [[symbols/backend/app/utils.py/verify_password_reset_token|verify_password_reset_token]]: Decodes a reset JWT and returns the email in `sub`, or None if the signature is invalid or it expired.
- [[symbols/frontend/src/routes/recover-password.tsx/RecoverPassword|RecoverPassword]]: Form that posts the email to `LoginService.recoverPassword` (path param), then shows "Password recovery email sent successfully" and resets the form.
- [[symbols/frontend/src/routes/reset-password.tsx/ResetPassword|ResetPassword]]: New-password form (min 8 chars, must match confirmation) that sends `{ new_password, token }` to `LoginService.resetPassword`, then toasts success and navigate…
- [[symbols/packages/react-email/emails/reset_password.tsx/ResetPassword|ResetPassword]]: Password-recovery email greeting `username`, with a "Reset password" button and copyable link to `{FRONTEND_HOST}/reset-password?token=...` and a note that it…
