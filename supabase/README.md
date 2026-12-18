# supabase/

`schema.sql` is the whole database of the app: schema `learnings` in the shared Supabase project.

## What it holds
Tables `learnings_profiles`, `learnings_courses`, `learnings_item_states` (FSRS cards), `learnings_custom_items`, `learnings_sessions`, `learnings_game_results`, `learnings_lesson_progress`,
`learnings_achievements`, `learnings_test_results`, `learnings_user_settings`, `learnings_app_flags`. RPCs `learnings.learnings_community_stats()` and
`learnings.delete_account_data(uuid)`. Helper `learnings.learnings_is_admin()`.

## Rules
- RLS on every table. Own rows: `public.has_app('learnings') and user_id = (select auth.uid())`. Rows that point at a
  course or session must point at one the caller owns.
- `learnings_app_flags`: any user of the app reads; only `public.app_role('learnings') = 'admin'` writes.
- `learnings_community_stats()`: security definer; aggregates plus cards of profiles with `dashboard_opt_in = true`. No emails, no
  user ids, no ranking (cards sorted by name).
- `delete_account_data(uuid)`: called by the platform's `public.delete_my_account()`; nobody else may execute it.
- Additive only: nothing outside our own `learnings_*` objects is ever dropped, altered or deleted (enforced by tests/unit/schema.test.ts). Tables and functions carry the `learnings_` prefix because the database is shared with other projects.
- Idempotent: safe to run any number of times. No `begin`/`commit` (the workflow wraps it in one transaction).
- Changing a table later: add `alter table ... add column if not exists` lines to this file; keep it re-runnable.

## How it is applied
1. Prerequisite: the platform SQL (`infra/supabase/ciam.sql`) is applied (`public.has_app` must exist; the file stops with
   an error otherwise).
2. The app is in `infra/apps.json` with `"schema": "learnings"`, and `npm run rollout -- app:add learnings` has run
   (it exposes the schema to the API). See `docs/ops.md`.
3. `.github/workflows/db.yml` runs `psql --single-transaction -f supabase/schema.sql` on a push to `main` that touches
   `supabase/**`, or manually (Actions > db > Run workflow). It reads `SUPABASE_DB_HOST`, `SUPABASE_DB_USER` and
   `SUPABASE_DB_PASSWORD` from the `core-db` GitHub environment.

Manual run against a throwaway local Postgres (never the shared project by hand):
`psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f supabase/schema.sql` (needs `auth.users`, `auth.uid()`, `auth.jwt()`,
the roles `anon`/`authenticated` and the platform `has_app`/`app_role` functions).

## Not verified
The SQL has not been executed against any database.
