---
id: "flow:recover-and-reset-a-forgotten-password"
type: "flow"
tags:
  - "neuroplex/flow"
aliases:
  - "Recover and reset a forgotten password"
---

# Recover and reset a forgotten password

On `/recover-password` the user submits their email; if it is registered the backend signs a 48-hour reset JWT and emails a link to `/reset-password?token=...` (the response is identical either way). Opening the link and submitting a new password calls `POST /reset-password/`, which verifies the token, finds the user and stores the new hash.

## Relationships

### Steps

1. [[symbols/frontend/src/routes/recover-password.tsx/RecoverPassword|RecoverPassword]]: Form that posts the email to `LoginService.recoverPassword` (path param), then shows "Password recovery email sent successfully" and resets the form.
2. [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPassword.md|LoginService.recoverPassword]]: POST `/api/v1/password-recovery/{email}`: asks the backend to email a reset link. Always resolves with the same generic message whether or not the email exists…
3. [[symbols/backend/app/api/routes/login.py/recover_password|recover_password]]: POST `/password-recovery/{email}`: if a user with that email exists, signs a reset token and sends the reset-password email; always returns the same message so…
4. [[symbols/backend/app/utils.py/generate_password_reset_token|generate_password_reset_token]]: Signs an HS256 JWT with `SECRET_KEY` whose `sub` is the email, valid from now for `EMAIL_RESET_TOKEN_EXPIRE_HOURS` (48 h by default).
5. [[symbols/backend/app/utils.py/generate_reset_password_email|generate_reset_password_email]]: Builds the password-recovery email: a link to `{FRONTEND_HOST}/reset-password?token=...` and the token validity in hours, rendered from `reset_password.html`.
6. [[symbols/backend/app/utils.py/send_email|send_email]]: Sends an HTML email via SMTP using the host/port/TLS/SSL/credentials from settings and logs the result. Asserts `settings.emails_enabled`, so callers must chec…
7. [[symbols/frontend/src/routes/reset-password.tsx/ResetPassword|ResetPassword]]: New-password form (min 8 chars, must match confirmation) that sends `{ new_password, token }` to `LoginService.resetPassword`, then toasts success and navigate…
8. [[symbols/frontend/src/client/sdk.gen.ts/LoginService.resetPassword.md|LoginService.resetPassword]]: POST `/api/v1/reset-password/` with a `NewPassword` body (`token` from the emailed link and `new_password`). Used by the reset-password page.
9. [[symbols/backend/app/api/routes/login.py/reset_password|reset_password]]: POST `/reset-password/`: verifies the reset JWT in `NewPassword.token`, loads the user by the email inside it, rejects invalid tokens and unknown users (same "…
10. [[symbols/backend/app/utils.py/verify_password_reset_token|verify_password_reset_token]]: Decodes a reset JWT and returns the email in `sub`, or None if the signature is invalid or it expired.
11. [[symbols/backend/app/crud.py/update_user|update_user]]: Applies only the fields actually set on a `UserUpdate` to an existing user (`exclude_unset`), hashing `password` into `hashed_password` if present, then commit…
12. [[symbols/backend/app/core/security.py/get_password_hash|get_password_hash]]: Hashes a plain password with the pwdlib `PasswordHash` (Argon2 by default); used whenever a password is created or changed.
