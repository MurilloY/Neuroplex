---
id: "file:frontend/src/client/types.gen.ts"
type: "file"
path: "frontend/src/client/types.gen.ts"
tags:
  - "neuroplex/file"
  - "generated"
  - "types"
aliases:
  - "types.gen.ts"
---

# frontend/src/client/types.gen.ts

Generated TypeScript types mirroring the backend OpenAPI schema: model types (`UserPublic`, `ItemCreate`, `Token`...) that match `backend/app/models.py`, plus `<tag><Operation>Data/Errors/Responses` types describing each endpoint's URL, parameters and status-coded results. Used to type SDK calls and React forms.

## Relationships

### Contains

- `ClientOptions` (type, L3-5)
- [[symbols/frontend/src/client/types.gen.ts/Body_login_login_access_token|Body_login_login_access_token]] (type, L10-35)
- [[symbols/frontend/src/client/types.gen.ts/HTTPValidationError|HTTPValidationError]] (type, L40-45)
- [[symbols/frontend/src/client/types.gen.ts/ItemCreate|ItemCreate]] (type, L50-59)
- [[symbols/frontend/src/client/types.gen.ts/ItemPublic|ItemPublic]] (type, L64-85)
- [[symbols/frontend/src/client/types.gen.ts/ItemUpdate|ItemUpdate]] (type, L90-99)
- [[symbols/frontend/src/client/types.gen.ts/ItemsPublic|ItemsPublic]] (type, L104-113)
- [[symbols/frontend/src/client/types.gen.ts/Message|Message]] (type, L118-123)
- [[symbols/frontend/src/client/types.gen.ts/NewPassword|NewPassword]] (type, L128-137)
- [[symbols/frontend/src/client/types.gen.ts/PrivateUserCreate|PrivateUserCreate]] (type, L142-159)
- [[symbols/frontend/src/client/types.gen.ts/Token|Token]] (type, L164-173)
- [[symbols/frontend/src/client/types.gen.ts/UpdatePassword|UpdatePassword]] (type, L178-187)
- [[symbols/frontend/src/client/types.gen.ts/UserCreate|UserCreate]] (type, L192-213)
- [[symbols/frontend/src/client/types.gen.ts/UserPublic|UserPublic]] (type, L218-243)
- [[symbols/frontend/src/client/types.gen.ts/UserRegister|UserRegister]] (type, L248-261)
- [[symbols/frontend/src/client/types.gen.ts/UserUpdate|UserUpdate]] (type, L266-287)
- [[symbols/frontend/src/client/types.gen.ts/UserUpdateMe|UserUpdateMe]] (type, L292-301)
- [[symbols/frontend/src/client/types.gen.ts/UsersPublic|UsersPublic]] (type, L306-315)
- [[symbols/frontend/src/client/types.gen.ts/ValidationError|ValidationError]] (type, L320-343)
- [[symbols/frontend/src/client/types.gen.ts/loginLoginAccessTokenData|loginLoginAccessTokenData]] (type, L345-350)
- [[symbols/frontend/src/client/types.gen.ts/loginLoginAccessTokenErrors|loginLoginAccessTokenErrors]] (type, L352-357)
- `loginLoginAccessTokenError` (type, L359-359)
- [[symbols/frontend/src/client/types.gen.ts/loginLoginAccessTokenResponses|loginLoginAccessTokenResponses]] (type, L361-366)
- `loginLoginAccessTokenResponse` (type, L368-368)
- [[symbols/frontend/src/client/types.gen.ts/loginTestTokenData|loginTestTokenData]] (type, L370-375)
- [[symbols/frontend/src/client/types.gen.ts/loginTestTokenResponses|loginTestTokenResponses]] (type, L377-382)
- `loginTestTokenResponse` (type, L384-384)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordData|loginRecoverPasswordData]] (type, L386-396)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordErrors|loginRecoverPasswordErrors]] (type, L398-403)
- `loginRecoverPasswordError` (type, L405-405)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordResponses|loginRecoverPasswordResponses]] (type, L407-412)
- `loginRecoverPasswordResponse` (type, L414-414)
- [[symbols/frontend/src/client/types.gen.ts/loginResetPasswordData|loginResetPasswordData]] (type, L416-421)
- [[symbols/frontend/src/client/types.gen.ts/loginResetPasswordErrors|loginResetPasswordErrors]] (type, L423-428)
- `loginResetPasswordError` (type, L430-430)
- [[symbols/frontend/src/client/types.gen.ts/loginResetPasswordResponses|loginResetPasswordResponses]] (type, L432-437)
- `loginResetPasswordResponse` (type, L439-439)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordHtmlContentData|loginRecoverPasswordHtmlContentData]] (type, L441-451)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordHtmlContentErrors|loginRecoverPasswordHtmlContentErrors]] (type, L453-458)
- `loginRecoverPasswordHtmlContentError` (type, L460-460)
- [[symbols/frontend/src/client/types.gen.ts/loginRecoverPasswordHtmlContentResponses|loginRecoverPasswordHtmlContentResponses]] (type, L462-467)
- `loginRecoverPasswordHtmlContentResponse` (type, L469-469)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUsersData|usersReadUsersData]] (type, L471-485)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUsersErrors|usersReadUsersErrors]] (type, L487-492)
- `usersReadUsersError` (type, L494-494)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUsersResponses|usersReadUsersResponses]] (type, L496-501)
- `usersReadUsersResponse` (type, L503-503)
- [[symbols/frontend/src/client/types.gen.ts/usersCreateUserData|usersCreateUserData]] (type, L505-510)
- [[symbols/frontend/src/client/types.gen.ts/usersCreateUserErrors|usersCreateUserErrors]] (type, L512-517)
- `usersCreateUserError` (type, L519-519)
- [[symbols/frontend/src/client/types.gen.ts/usersCreateUserResponses|usersCreateUserResponses]] (type, L521-526)
- `usersCreateUserResponse` (type, L528-528)
- [[symbols/frontend/src/client/types.gen.ts/usersDeleteUserMeData|usersDeleteUserMeData]] (type, L530-535)
- [[symbols/frontend/src/client/types.gen.ts/usersDeleteUserMeResponses|usersDeleteUserMeResponses]] (type, L537-542)
- `usersDeleteUserMeResponse` (type, L544-544)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUserMeData|usersReadUserMeData]] (type, L546-551)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUserMeResponses|usersReadUserMeResponses]] (type, L553-558)
- `usersReadUserMeResponse` (type, L560-560)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserMeData|usersUpdateUserMeData]] (type, L562-567)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserMeErrors|usersUpdateUserMeErrors]] (type, L569-574)
- `usersUpdateUserMeError` (type, L576-576)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserMeResponses|usersUpdateUserMeResponses]] (type, L578-583)
- `usersUpdateUserMeResponse` (type, L585-585)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdatePasswordMeData|usersUpdatePasswordMeData]] (type, L587-592)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdatePasswordMeErrors|usersUpdatePasswordMeErrors]] (type, L594-599)
- `usersUpdatePasswordMeError` (type, L601-601)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdatePasswordMeResponses|usersUpdatePasswordMeResponses]] (type, L603-608)
- `usersUpdatePasswordMeResponse` (type, L610-610)
- [[symbols/frontend/src/client/types.gen.ts/usersRegisterUserData|usersRegisterUserData]] (type, L612-617)
- [[symbols/frontend/src/client/types.gen.ts/usersRegisterUserErrors|usersRegisterUserErrors]] (type, L619-624)
- `usersRegisterUserError` (type, L626-626)
- [[symbols/frontend/src/client/types.gen.ts/usersRegisterUserResponses|usersRegisterUserResponses]] (type, L628-633)
- `usersRegisterUserResponse` (type, L635-635)
- [[symbols/frontend/src/client/types.gen.ts/usersDeleteUserData|usersDeleteUserData]] (type, L637-647)
- [[symbols/frontend/src/client/types.gen.ts/usersDeleteUserErrors|usersDeleteUserErrors]] (type, L649-654)
- `usersDeleteUserError` (type, L656-656)
- [[symbols/frontend/src/client/types.gen.ts/usersDeleteUserResponses|usersDeleteUserResponses]] (type, L658-663)
- `usersDeleteUserResponse` (type, L665-665)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUserByIdData|usersReadUserByIdData]] (type, L667-677)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUserByIdErrors|usersReadUserByIdErrors]] (type, L679-684)
- `usersReadUserByIdError` (type, L686-686)
- [[symbols/frontend/src/client/types.gen.ts/usersReadUserByIdResponses|usersReadUserByIdResponses]] (type, L688-693)
- `usersReadUserByIdResponse` (type, L695-695)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserData|usersUpdateUserData]] (type, L697-707)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserErrors|usersUpdateUserErrors]] (type, L709-714)
- `usersUpdateUserError` (type, L716-716)
- [[symbols/frontend/src/client/types.gen.ts/usersUpdateUserResponses|usersUpdateUserResponses]] (type, L718-723)
- `usersUpdateUserResponse` (type, L725-725)
- [[symbols/frontend/src/client/types.gen.ts/utilsTestEmailData|utilsTestEmailData]] (type, L727-737)
- [[symbols/frontend/src/client/types.gen.ts/utilsTestEmailErrors|utilsTestEmailErrors]] (type, L739-744)
- `utilsTestEmailError` (type, L746-746)
- [[symbols/frontend/src/client/types.gen.ts/utilsTestEmailResponses|utilsTestEmailResponses]] (type, L748-753)
- `utilsTestEmailResponse` (type, L755-755)
- [[symbols/frontend/src/client/types.gen.ts/utilsHealthCheckData|utilsHealthCheckData]] (type, L757-762)
- [[symbols/frontend/src/client/types.gen.ts/utilsHealthCheckResponses|utilsHealthCheckResponses]] (type, L764-771)
- `utilsHealthCheckResponse` (type, L773-773)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemsData|itemsReadItemsData]] (type, L775-789)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemsErrors|itemsReadItemsErrors]] (type, L791-796)
- `itemsReadItemsError` (type, L798-798)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemsResponses|itemsReadItemsResponses]] (type, L800-805)
- `itemsReadItemsResponse` (type, L807-807)
- [[symbols/frontend/src/client/types.gen.ts/itemsCreateItemData|itemsCreateItemData]] (type, L809-814)
- [[symbols/frontend/src/client/types.gen.ts/itemsCreateItemErrors|itemsCreateItemErrors]] (type, L816-821)
- `itemsCreateItemError` (type, L823-823)
- [[symbols/frontend/src/client/types.gen.ts/itemsCreateItemResponses|itemsCreateItemResponses]] (type, L825-830)
- `itemsCreateItemResponse` (type, L832-832)
- [[symbols/frontend/src/client/types.gen.ts/itemsDeleteItemData|itemsDeleteItemData]] (type, L834-844)
- [[symbols/frontend/src/client/types.gen.ts/itemsDeleteItemErrors|itemsDeleteItemErrors]] (type, L846-851)
- `itemsDeleteItemError` (type, L853-853)
- [[symbols/frontend/src/client/types.gen.ts/itemsDeleteItemResponses|itemsDeleteItemResponses]] (type, L855-860)
- `itemsDeleteItemResponse` (type, L862-862)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemData|itemsReadItemData]] (type, L864-874)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemErrors|itemsReadItemErrors]] (type, L876-881)
- `itemsReadItemError` (type, L883-883)
- [[symbols/frontend/src/client/types.gen.ts/itemsReadItemResponses|itemsReadItemResponses]] (type, L885-890)
- `itemsReadItemResponse` (type, L892-892)
- [[symbols/frontend/src/client/types.gen.ts/itemsUpdateItemData|itemsUpdateItemData]] (type, L894-904)
- [[symbols/frontend/src/client/types.gen.ts/itemsUpdateItemErrors|itemsUpdateItemErrors]] (type, L906-911)
- `itemsUpdateItemError` (type, L913-913)
- [[symbols/frontend/src/client/types.gen.ts/itemsUpdateItemResponses|itemsUpdateItemResponses]] (type, L915-920)
- `itemsUpdateItemResponse` (type, L922-922)
- [[symbols/frontend/src/client/types.gen.ts/privateCreateUserData|privateCreateUserData]] (type, L924-929)
- [[symbols/frontend/src/client/types.gen.ts/privateCreateUserErrors|privateCreateUserErrors]] (type, L931-936)
- `privateCreateUserError` (type, L938-938)
- [[symbols/frontend/src/client/types.gen.ts/privateCreateUserResponses|privateCreateUserResponses]] (type, L940-945)
- `privateCreateUserResponse` (type, L947-947)

### Part of

- [[modules/frontend/src/client|frontend/src/client]]

### Used by

- Imported by: [[files/frontend/src/client/client.gen.ts.md|frontend/src/client/client.gen.ts]], [[files/frontend/src/client/index.ts.md|frontend/src/client/index.ts]], [[files/frontend/src/client/sdk.gen.ts.md|frontend/src/client/sdk.gen.ts]]

### Concepts

- [[concepts/generated-api-client-openapi-contract|Generated API client (OpenAPI contract)]]
