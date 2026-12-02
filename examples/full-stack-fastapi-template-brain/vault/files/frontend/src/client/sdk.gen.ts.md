---
id: "file:frontend/src/client/sdk.gen.ts"
type: "file"
path: "frontend/src/client/sdk.gen.ts"
tags:
  - "neuroplex/file"
  - "api-client"
  - "generated"
  - "openapi"
aliases:
  - "sdk.gen.ts"
---

# frontend/src/client/sdk.gen.ts

Generated typed SDK, one static class per OpenAPI tag (`LoginService`, `UsersService`, `UtilsService`, `ItemsService`, `PrivateService`). Each method maps 1:1 to a FastAPI route under `/api/v1`, attaches bearer auth where the route requires it and returns the typed response. Regenerate with `scripts/generate-client.sh` after backend changes; do not edit by hand.

## Relationships

### Contains

- [[symbols/frontend/src/client/sdk.gen.ts/Options|Options]] (type, L7-19)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService|LoginService]] (class, L21-97)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService.loginAccessToken.md|LoginService.loginAccessToken]] (method, L27-38)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService.testToken.md|LoginService.testToken]] (method, L45-52)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPassword.md|LoginService.recoverPassword]] (method, L59-65)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService.resetPassword.md|LoginService.resetPassword]] (method, L72-82)
- [[symbols/frontend/src/client/sdk.gen.ts/LoginService.recoverPasswordHtmlContent.md|LoginService.recoverPasswordHtmlContent]] (method, L89-96)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService|UsersService]] (class, L99-258)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUsers.md|UsersService.readUsers]] (method, L105-112)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.createUser.md|UsersService.createUser]] (method, L119-130)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUserMe.md|UsersService.deleteUserMe]] (method, L137-144)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserMe.md|UsersService.readUserMe]] (method, L151-158)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUserMe.md|UsersService.updateUserMe]] (method, L165-176)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updatePasswordMe.md|UsersService.updatePasswordMe]] (method, L183-194)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.registerUser.md|UsersService.registerUser]] (method, L201-211)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.deleteUser.md|UsersService.deleteUser]] (method, L218-225)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.readUserById.md|UsersService.readUserById]] (method, L232-239)
- [[symbols/frontend/src/client/sdk.gen.ts/UsersService.updateUser.md|UsersService.updateUser]] (method, L246-257)
- [[symbols/frontend/src/client/sdk.gen.ts/UtilsService|UtilsService]] (class, L260-285)
- [[symbols/frontend/src/client/sdk.gen.ts/UtilsService.testEmail.md|UtilsService.testEmail]] (method, L266-273)
- [[symbols/frontend/src/client/sdk.gen.ts/UtilsService.healthCheck.md|UtilsService.healthCheck]] (method, L278-284)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService|ItemsService]] (class, L287-365)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItems.md|ItemsService.readItems]] (method, L293-300)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.createItem.md|ItemsService.createItem]] (method, L307-318)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.deleteItem.md|ItemsService.deleteItem]] (method, L325-332)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.readItem.md|ItemsService.readItem]] (method, L339-346)
- [[symbols/frontend/src/client/sdk.gen.ts/ItemsService.updateItem.md|ItemsService.updateItem]] (method, L353-364)
- [[symbols/frontend/src/client/sdk.gen.ts/PrivateService|PrivateService]] (class, L367-384)
- [[symbols/frontend/src/client/sdk.gen.ts/PrivateService.createUser.md|PrivateService.createUser]] (method, L373-383)

### Part of

- [[modules/frontend/src/client|frontend/src/client]]

### Uses

- Imports: [[files/frontend/src/client/client.gen.ts.md|frontend/src/client/client.gen.ts]], [[files/frontend/src/client/client/index.ts.md|frontend/src/client/client/index.ts]], [[files/frontend/src/client/types.gen.ts.md|frontend/src/client/types.gen.ts]]

### Used by

- Imported by: [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
