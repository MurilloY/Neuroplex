---
id: "symbol:backend/app/api/routes/login.py#login_access_token"
type: "symbol"
kind: "route"
path: "backend/app/api/routes/login.py"
lines: "23-42"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "login_access_token"
---

# login_access_token

**route** · lines 23-42 · in [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

POST `/login/access-token`: takes an OAuth2 form (`username` = email), runs `crud.authenticate`, rejects bad credentials or inactive users with 400, and returns a `Token` whose JWT `sub` is the user id, valid for `ACCESS_TOKEN_EXPIRE_MINUTES` (8 days). It is also the `tokenUrl` of the OAuth2 scheme used by Swagger UI.

## Relationships

### Part of

- [[files/backend/app/api/routes/login.py.md|backend/app/api/routes/login.py]]

### Uses

- Calls: [[symbols/backend/app/crud.py/authenticate|authenticate]], [[symbols/backend/app/models.py/Token|Token]], [[symbols/backend/app/core/security.py/create_access_token|create_access_token]]

### Used by

- Requested over HTTP by: [[symbols/backend/tests/utils/user.py/user_authentication_headers|user_authentication_headers]], [[symbols/backend/tests/api/routes/test_login.py/test_get_access_token|test_get_access_token]], [[symbols/backend/tests/utils/utils.py/get_superuser_token_headers|get_superuser_token_headers]], [[symbols/frontend/src/client/sdk.gen.ts/LoginService.loginAccessToken.md|LoginService.loginAccessToken]], [[symbols/backend/tests/api/routes/test_login.py/test_get_access_token_incorrect_password|test_get_access_token_incorrect_password]], [[symbols/backend/tests/api/routes/test_users.py/test_get_existing_user_current_user|test_get_existing_user_current_user]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_bcrypt_password_upgrades_to_argon2|test_login_with_bcrypt_password_upgrades_to_argon2]], [[symbols/backend/tests/api/routes/test_login.py/test_login_with_argon2_password_keeps_hash|test_login_with_argon2_password_keeps_hash]], [[symbols/backend/tests/api/routes/test_users.py/test_delete_user_me|test_delete_user_me]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]

### Flows

- [[flows/log-in|Log in]] (step 4)
