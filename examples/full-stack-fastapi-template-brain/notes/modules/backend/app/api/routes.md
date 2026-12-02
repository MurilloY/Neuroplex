| Router | Prefix | Auth |
|---|---|---|
| `login.py` | (none) | public, except `test-token` (user) and `password-recovery-html-content` (superuser) |
| `users.py` | `/users` | `/signup` public; `/me*` current user; list/create/update/delete by id superuser |
| `items.py` | `/items` | current user; owner-or-superuser check per item |
| `utils.py` | `/utils` | `test-email` superuser; `health-check` public |
| `private.py` | `/private` | none, mounted only in development |

- Authorization is expressed with `dependencies=[Depends(get_current_active_superuser)]` or a `CurrentUser` parameter plus inline ownership checks.
- Anti-enumeration: password recovery always answers the same; reset uses one "Invalid token" error for bad tokens and unknown users.
- Route function names become SDK method names in the frontend (`<tag>-<name>` operation IDs), so renaming one is a client-breaking change until `scripts/generate-client.sh` is rerun.
