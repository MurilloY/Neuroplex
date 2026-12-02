# Recover and reset a forgotten password

On `/recover-password` the user submits their email; if it is registered the backend signs a 48-hour reset JWT and emails a link to `/reset-password?token=...` (the response is identical either way). Opening the link and submitting a new password calls `POST /reset-password/`, which verifies the token, finds the user and stores the new hash.

## Steps

1. `RecoverPassword` (frontend/src/routes/recover-password.tsx): Form that posts the email to `LoginService.recoverPassword` (path param), then shows "Password recovery email sent successfully" and resets the form.
2. `LoginService.recoverPassword` (frontend/src/client/sdk.gen.ts): POST `/api/v1/password-recovery/{email}`: asks the backend to email a reset link. Always resolves with the same generic message whether or not the email exists. Used by the recover-password page.
3. `recover_password` (backend/app/api/routes/login.py): POST `/password-recovery/{email}`: if a user with that email exists, signs a reset token and sends the reset-password email; always returns the same message so the endpoint cannot be used to discover registered emails.
4. `generate_password_reset_token` (backend/app/utils.py): Signs an HS256 JWT with `SECRET_KEY` whose `sub` is the email, valid from now for `EMAIL_RESET_TOKEN_EXPIRE_HOURS` (48 h by default).
5. `generate_reset_password_email` (backend/app/utils.py): Builds the password-recovery email: a link to `{FRONTEND_HOST}/reset-password?token=...` and the token validity in hours, rendered from `reset_password.html`.
6. `send_email` (backend/app/utils.py): Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must check it (or accept a failure) when SMTP is not configured.
7. `ResetPassword` (frontend/src/routes/reset-password.tsx): New-password form (min 8 chars, must match confirmation) that sends `{ new_password, token }` to `LoginService.resetPassword`, then toasts success and navigates to `/login`; invalid or expired tokens surface as an error toast.
8. `LoginService.resetPassword` (frontend/src/client/sdk.gen.ts): POST `/api/v1/reset-password/` with a `NewPassword` body (`token` from the emailed link and `new_password`). Used by the reset-password page.
9. `reset_password` (backend/app/api/routes/login.py): POST `/reset-password/`: verifies the reset JWT in `NewPassword.token`, loads the user by the email inside it, rejects invalid tokens and unknown users (same "Invalid token" error) and inactive users, then saves the new hashed password via `crud.update_user`.
10. `verify_password_reset_token` (backend/app/utils.py): Decodes a reset JWT and returns the email in `sub`, or None if the signature is invalid or it expired.
11. `update_user` (backend/app/crud.py): Applies only the fields actually set on a `UserUpdate` to an existing user (`exclude_unset`), hashing `password` into `hashed_password` if present, then commits. Used by admin edits and the reset-password route.
12. `get_password_hash` (backend/app/core/security.py)
