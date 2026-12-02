---
id: "concept:user-accounts-and-self-service"
type: "concept"
tags:
  - "neuroplex/concept"
aliases:
  - "User accounts and self-service"
---

# User accounts and self-service

Anyone can sign up (`UserRegister` cannot set privilege flags), then manage their own profile, password and account under `/users/me`. Users have a unique email, optional full name, active flag and creation date.

## Relationships

### Members

- [[modules/frontend/src/components/UserSettings|frontend/src/components/UserSettings]]: The tabs of the `/settings` page for the logged-in user: view/edit profile (name, email), change password, and delete the account. They call the self-service `…
- [[symbols/backend/app/api/routes/users.py/delete_user_me|delete_user_me]]: DELETE `/users/me`: deletes the caller's account (their items go with it through the cascade); superusers get 403 so the system cannot lose its admin this way.
- [[symbols/backend/app/api/routes/users.py/read_user_me|read_user_me]]: GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
- [[symbols/backend/app/api/routes/users.py/register_user|register_user]]: POST `/users/signup` (public): rejects existing emails with 400, converts `UserRegister` to `UserCreate` (so `is_superuser` stays false) and creates the user.…
- [[symbols/backend/app/api/routes/users.py/update_password_me|update_password_me]]: PATCH `/users/me/password`: checks `current_password` (400 "Incorrect password"), refuses a new password equal to the current one, then stores the new hash.
- [[symbols/backend/app/api/routes/users.py/update_user_me|update_user_me]]: PATCH `/users/me`: updates the caller's `full_name`/`email` from `UserUpdateMe`, returning 409 if the new email belongs to another user.
- [[symbols/backend/app/models.py/User|User]]: The `user` database table: UUID primary key, `hashed_password`, `created_at` timestamp and an `items` relationship with `cascade_delete=True`, so deleting a us…
- [[symbols/backend/app/models.py/UserRegister|UserRegister]]: Public self-signup payload: only email, password and optional full name, so anonymous users cannot grant themselves superuser or activation flags.
- [[symbols/backend/app/models.py/UserUpdateMe|UserUpdateMe]]: Payload for a user editing their own profile: only `full_name` and `email`, so users cannot change their own privileges.
- [[symbols/frontend/src/components/UserSettings/ChangePassword.tsx/ChangePassword|ChangePassword]]: Validates on submit (all fields >= 8 chars, new must match confirmation) and calls `UsersService.updatePasswordMe` (`PATCH /users/me/password`); errors like "I…
- [[symbols/frontend/src/components/UserSettings/DeleteConfirmation.tsx/DeleteConfirmation|DeleteConfirmation]]: On confirm calls `UsersService.deleteUserMe` (`DELETE /users/me`), toasts success and runs `useAuth().logout()` (removes the token, goes to `/login`); invalida…
- [[symbols/frontend/src/components/UserSettings/UserInformation.tsx/UserInformation|UserInformation]]: Read-only view of full name and email that switches to an edit form; on save sends only the changed fields as `UserUpdateMe` to `UsersService.updateUserMe` (40…
- [[symbols/frontend/src/routes/_layout/settings.tsx/UserSettings|UserSettings]]: Renders the My profile (`UserInformation`), Password (`ChangePassword`) and Danger zone (`DeleteAccount`) tabs once the current user is loaded. It slices the t…
- [[symbols/frontend/src/routes/signup.tsx/SignUp|SignUp]]: Registration form; strips `confirm_password` and calls `signUpMutation.mutate`, which hits `POST /users/signup` and navigates to `/login` on success.
