# Password recovery

A user who forgot their password requests a reset email; the backend signs a 48-hour JWT containing the email, sends a link to `/reset-password?token=...`, and later verifies the token to store the new password. Responses never reveal whether an email is registered.

## Where it lives

- `recover_password` (backend/app/api/routes/login.py): POST `/password-recovery/{email}`: if a user with that email exists, signs a reset token and sends the reset-password email; always returns the same message so the endpoint cannot be used to discover registered emails.
- `reset_password` (backend/app/api/routes/login.py): POST `/reset-password/`: verifies the reset JWT in `NewPassword.token`, loads the user by the email inside it, rejects invalid tokens and unknown users (same "Invalid token" error) and inactive users, then saves the new hashed password via `crud.update_user`.
- `generate_password_reset_token` (backend/app/utils.py): Signs an HS256 JWT with `SECRET_KEY` whose `sub` is the email, valid from now for `EMAIL_RESET_TOKEN_EXPIRE_HOURS` (48 h by default).
- `verify_password_reset_token` (backend/app/utils.py): Decodes a reset JWT and returns the email in `sub`, or None if the signature is invalid or it expired.
- `generate_reset_password_email` (backend/app/utils.py): Builds the password-recovery email: a link to `{FRONTEND_HOST}/reset-password?token=...` and the token validity in hours, rendered from `reset_password.html`.
- `recover_password_html_content` (backend/app/api/routes/login.py): POST `/password-recovery-html-content/{email}` (superuser only): generates a real reset token and returns the rendered recovery email as HTML instead of sending it, for previewing templates.
- `RecoverPassword` (frontend/src/routes/recover-password.tsx): Form that posts the email to `LoginService.recoverPassword` (path param), then shows "Password recovery email sent successfully" and resets the form.
- `ResetPassword` (frontend/src/routes/reset-password.tsx): New-password form (min 8 chars, must match confirmation) that sends `{ new_password, token }` to `LoginService.resetPassword`, then toasts success and navigates to `/login`; invalid or expired tokens surface as an error toast.
- `ResetPassword` (packages/react-email/emails/reset_password.tsx): Password-recovery email greeting `username`, with a "Reset password" button and copyable link to `{FRONTEND_HOST}/reset-password?token=...` and a note that it expires in `valid_hours` hours. Filled by `generate_reset_password_email`.
- `NewPassword` (backend/app/models.py): Reset-password request body: the emailed reset `token` and the `new_password` (8-128 chars).
- `frontend/tests/reset-password.spec.ts`: E2E tests of password recovery: the recover page UI, the full flow of requesting a reset, opening the link from the Mailpit email and logging in with the new password, an invalid reset link, and weak-password validation.
