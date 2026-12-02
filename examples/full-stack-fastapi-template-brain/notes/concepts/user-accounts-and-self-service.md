# User accounts and self-service

Anyone can sign up (`UserRegister` cannot set privilege flags), then manage their own profile, password and account under `/users/me`. Users have a unique email, optional full name, active flag and creation date.

## Where it lives

- `User` (backend/app/models.py): The `user` database table: UUID primary key, `hashed_password`, `created_at` timestamp and an `items` relationship with `cascade_delete=True`, so deleting a user removes their items.
- `register_user` (backend/app/api/routes/users.py): POST `/users/signup` (public): rejects existing emails with 400, converts `UserRegister` to `UserCreate` (so `is_superuser` stays false) and creates the user. No email is sent and no token is returned; the user logs in afterwards.
- `read_user_me` (backend/app/api/routes/users.py): GET `/users/me`: returns the authenticated user as `UserPublic`; backs the frontend's `currentUser` query.
- `update_user_me` (backend/app/api/routes/users.py): PATCH `/users/me`: updates the caller's `full_name`/`email` from `UserUpdateMe`, returning 409 if the new email belongs to another user.
- `update_password_me` (backend/app/api/routes/users.py): PATCH `/users/me/password`: checks `current_password` (400 "Incorrect password"), refuses a new password equal to the current one, then stores the new hash.
- `delete_user_me` (backend/app/api/routes/users.py): DELETE `/users/me`: deletes the caller's account (their items go with it through the cascade); superusers get 403 so the system cannot lose its admin this way.
- `UserRegister` (backend/app/models.py): Public self-signup payload: only email, password and optional full name, so anonymous users cannot grant themselves superuser or activation flags.
- `UserUpdateMe` (backend/app/models.py): Payload for a user editing their own profile: only `full_name` and `email`, so users cannot change their own privileges.
- `SignUp` (frontend/src/routes/signup.tsx): Registration form; strips `confirm_password` and calls `signUpMutation.mutate`, which hits `POST /users/signup` and navigates to `/login` on success.
- `frontend/src/components/UserSettings`: The tabs of the `/settings` page for the logged-in user: view/edit profile (name, email), change password, and delete the account. They call the self-service `/users/me` endpoints through `UsersService` and refresh or clear the cached current user afterwards.
- `UserSettings` (frontend/src/routes/_layout/settings.tsx): Renders the My profile (`UserInformation`), Password (`ChangePassword`) and Danger zone (`DeleteAccount`) tabs once the current user is loaded. It slices the tabs for superusers, but `slice(0, 3)` keeps all three, so superusers still see Danger zone even though the backend refuses to let them delete themselves.
- `UserInformation` (frontend/src/components/UserSettings/UserInformation.tsx): Read-only view of full name and email that switches to an edit form; on save sends only the changed fields as `UserUpdateMe` to `UsersService.updateUserMe` (409 if the email is taken), toasts, leaves edit mode and invalidates all queries so the sidebar and greeting update.
- `ChangePassword` (frontend/src/components/UserSettings/ChangePassword.tsx): Validates on submit (all fields >= 8 chars, new must match confirmation) and calls `UsersService.updatePasswordMe` (`PATCH /users/me/password`); errors like "Incorrect password" or reusing the current password come back from the API as toasts.
- `DeleteConfirmation` (frontend/src/components/UserSettings/DeleteConfirmation.tsx): On confirm calls `UsersService.deleteUserMe` (`DELETE /users/me`), toasts success and runs `useAuth().logout()` (removes the token, goes to `/login`); invalidates `["currentUser"]`. For superusers the API answers 403, which the global handler treats as a logout.
