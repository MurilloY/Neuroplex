---
id: "symbol:frontend/src/hooks/useAuth.ts#useAuth"
type: "symbol"
kind: "function"
path: "frontend/src/hooks/useAuth.ts"
lines: "18-67"
tags:
  - "neuroplex/symbol"
  - "auth"
  - "exported"
  - "login"
  - "signup"
aliases:
  - "useAuth"
---

# useAuth

**function** · lines 18-67 · in [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]]

Returns `{ user, loginMutation, signUpMutation, logout }`. `user` is the `["currentUser"]` query (`UsersService.readUserMe`, enabled only when a token exists); `loginMutation` posts credentials to `LoginService.loginAccessToken`, stores `access_token` in localStorage and navigates to `/`; `signUpMutation` calls `UsersService.registerUser` then navigates to `/login` and invalidates the `users` query; `logout` removes the token and goes to `/login`. Errors are shown as toasts via `handleError`.

## Relationships

### Part of

- [[files/frontend/src/hooks/useAuth.ts.md|frontend/src/hooks/useAuth.ts]]

### Uses

- Calls: [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]], [[symbols/frontend/src/hooks/useAuth.ts/isLoggedIn|isLoggedIn]], [[symbols/frontend/src/client/sdk.gen.ts/UsersService.registerUser.md|UsersService.registerUser]], [[symbols/frontend/src/client/sdk.gen.ts/LoginService.loginAccessToken.md|LoginService.loginAccessToken]]

### Concepts

- [[concepts/authentication-and-jwt-access-tokens|Authentication and JWT access tokens]]

### Flows

- [[flows/log-in|Log in]] (step 2)
- [[flows/sign-up|Sign up]] (step 2)
- [[flows/open-an-authenticated-page|Open an authenticated page]] (step 5)
- [[flows/delete-own-account|Delete own account]] (step 7)
