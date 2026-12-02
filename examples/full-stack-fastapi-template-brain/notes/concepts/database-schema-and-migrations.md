# Database schema and migrations

SQLModel classes define both the PostgreSQL tables (`user`, `item`) and the API schemas; Alembic migrations evolve the schema (UUID keys, cascade delete, created_at) and are applied by `prestart.sh` before seeding the first superuser.

## Where it lives

- `backend/app/models.py`: All SQLModel classes in one place: the `User` and `Item` tables (UUID keys, `created_at`, one-to-many with cascade delete) plus the request/response schemas derived from shared bases (create/update/public/list variants), and small payloads like `Message`, `Token`, `TokenPayload` and `NewPassword`. Field constraints here (email max 255, password 8-128 chars, title 1-255) are what the API validates.
- `backend/app/alembic/versions`: The migration history of the `user` and `item` tables, in order: initial integer-keyed tables -> VARCHAR(255) limits -> switch all IDs to UUIDs -> `ON DELETE CASCADE` from items to users -> `created_at` timestamps. Each migration mirrors a change in `app/models.py`.
- `backend/app/alembic/env.py`: Alembic runtime configuration: loads logging from `alembic.ini`, imports `app.models` so `SQLModel.metadata` knows every table, takes the URL from settings (not from the ini file), enables `compare_type` so column type changes are detected, and runs migrations offline or online.
- `backend/app/core/db.py`: Creates the global SQLModel/SQLAlchemy `engine` from `settings.DATABASE_URL` (with `pool_pre_ping`) and provides `init_db` to seed the first superuser. Imports `app.models` first so all table relationships are registered.
- `init_db` (backend/app/core/db.py): Ensures the superuser from `FIRST_SUPERUSER`/`FIRST_SUPERUSER_PASSWORD` exists, creating it via `crud.create_user` with `is_superuser=True` if not. It does not create tables; Alembic migrations do.
- `backend/app/initial_data.py`: Script run by `scripts/prestart.sh` after migrations to seed the database: opens a session on the shared engine and calls `init_db`, which creates the first superuser if missing.
- `get_current_user` (backend/app/api/deps.py): Decodes the bearer JWT with `SECRET_KEY`/HS256 into `TokenPayload`, loads the `User` whose id is `sub`, and returns it. Raises 403 "Could not validate credentials" for a bad or expired token, 404 if the user no longer exists and 400 if the user is inactive. Exposed as the `CurrentUser` type alias.
- `User` (backend/app/models.py): The `user` database table: UUID primary key, `hashed_password`, `created_at` timestamp and an `items` relationship with `cascade_delete=True`, so deleting a user removes their items.
- `Item` (backend/app/models.py): The `item` database table: UUID key, `created_at`, non-null `owner_id` foreign key to `user.id` with `ON DELETE CASCADE`, and the `owner` relationship.
