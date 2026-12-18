-- ADDITIVE ONLY GUARANTEE: this script never drops, truncates, alters or deletes anything that belongs to other
-- projects sharing this Supabase database. It only creates (if not exists / create or replace) our own objects: schema
-- `learnings`, tables `learnings.learnings_*`, functions `learnings.learnings_*`, and drops/recreates only OUR OWN
-- policies on OUR OWN tables. The only deletes are inside delete_account_data, on our own tables.
-- Learnings data model, in schema `learnings` of the shared Supabase project.
-- Needs the platform schema first (infra: supabase/ciam.sql, shared.sql): sign-in and account deletion live there, and
-- access comes from the token claim `app_access` (public.has_app / public.app_role).
-- Every row belongs to the user who created it; Row Level Security restricts access to the owner, and only to users
-- who have the `learnings` app. learnings_app_flags is readable by every user of the app and writable by its admins only.
-- Safe to run several times. Do not add begin/commit here.

do $$
begin
  if to_regprocedure('public.has_app(text)') is null or to_regprocedure('public.app_role(text)') is null then
    raise exception 'apply the platform schema first (infra supabase/ciam.sql): public.has_app(text) does not exist';
  end if;
end $$;

create schema if not exists learnings;

-- Administrator of this app: the token says so (app_access.learnings = 'admin').
create or replace function learnings.learnings_is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.app_role('learnings') = 'admin', false)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Tables

create table if not exists learnings.learnings_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '',
  ui_lang text not null default 'en',
  dashboard_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists learnings.learnings_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_lang text not null,
  source_lang text not null,
  current_lesson text,
  started_at timestamptz not null default now(),
  active boolean not null default true,
  unique (user_id, target_lang, source_lang)
);
create index if not exists learnings_courses_user_idx on learnings.learnings_courses (user_id);

-- One row per (course, item): the FSRS card (ts-fsrs field names). Written in batches at the end of a session.
create table if not exists learnings.learnings_item_states (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.learnings_courses (id) on delete cascade,
  item_id text not null,
  due timestamptz not null default now(),
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  state smallint not null default 0 check (state between 0 and 3), -- 0 new, 1 learning, 2 review, 3 relearning
  last_review timestamptz,
  primary key (user_id, course_id, item_id)
);
create index if not exists learnings_item_states_due_idx on learnings.learnings_item_states (user_id, course_id, due);

-- Words added from the translator that are not in the course lexicon.
create table if not exists learnings.learnings_custom_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.learnings_courses (id) on delete cascade,
  lemma text not null,
  translation text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists learnings_custom_items_user_idx on learnings.learnings_custom_items (user_id, course_id);

create table if not exists learnings.learnings_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.learnings_courses (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  xp integer not null default 0,
  mode text not null default 'recommended' check (mode in ('recommended', 'manual', 'test'))
);
create index if not exists learnings_sessions_user_idx on learnings.learnings_sessions (user_id, started_at desc);

-- user_id is kept on the row so the policy needs no join.
create table if not exists learnings.learnings_game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references learnings.learnings_sessions (id) on delete cascade,
  game_id text not null,
  score integer not null default 0,
  accuracy numeric not null default 0,
  duration_ms integer not null default 0,
  item_results jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists learnings_game_results_user_idx on learnings.learnings_game_results (user_id, game_id);
create index if not exists learnings_game_results_session_idx on learnings.learnings_game_results (session_id);

create table if not exists learnings.learnings_lesson_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.learnings_courses (id) on delete cascade,
  lesson_id text not null,
  mastery numeric not null default 0,
  completed_at timestamptz,
  primary key (user_id, course_id, lesson_id)
);

-- course_id is null for achievements that are not tied to one course. A unique index (not a key) handles the null.
create table if not exists learnings.learnings_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  achievement_id text not null,
  course_id uuid references learnings.learnings_courses (id) on delete cascade,
  unlocked_at timestamptz not null default now()
);
create unique index if not exists learnings_achievements_unique_idx
  on learnings.learnings_achievements (user_id, achievement_id, coalesce(course_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists learnings.learnings_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.learnings_courses (id) on delete cascade,
  taken_at timestamptz not null default now(),
  scores jsonb not null default '{}'::jsonb,
  cefr text not null default '',
  focus jsonb not null default '[]'::jsonb
);
create index if not exists learnings_test_results_user_idx on learnings.learnings_test_results (user_id, course_id, taken_at desc);

create table if not exists learnings.learnings_user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists learnings.learnings_app_flags (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- Row Level Security

alter table learnings.learnings_profiles enable row level security;
alter table learnings.learnings_courses enable row level security;
alter table learnings.learnings_item_states enable row level security;
alter table learnings.learnings_custom_items enable row level security;
alter table learnings.learnings_sessions enable row level security;
alter table learnings.learnings_game_results enable row level security;
alter table learnings.learnings_lesson_progress enable row level security;
alter table learnings.learnings_achievements enable row level security;
alter table learnings.learnings_test_results enable row level security;
alter table learnings.learnings_user_settings enable row level security;
alter table learnings.learnings_app_flags enable row level security;

drop policy if exists "learnings_profiles: owner" on learnings.learnings_profiles;
drop policy if exists "learnings_courses: owner" on learnings.learnings_courses;
drop policy if exists "learnings_item_states: owner" on learnings.learnings_item_states;
drop policy if exists "learnings_custom_items: owner" on learnings.learnings_custom_items;
drop policy if exists "learnings_sessions: owner" on learnings.learnings_sessions;
drop policy if exists "learnings_game_results: owner" on learnings.learnings_game_results;
drop policy if exists "learnings_lesson_progress: owner" on learnings.learnings_lesson_progress;
drop policy if exists "learnings_achievements: owner" on learnings.learnings_achievements;
drop policy if exists "learnings_test_results: owner" on learnings.learnings_test_results;
drop policy if exists "learnings_user_settings: owner" on learnings.learnings_user_settings;
drop policy if exists "learnings_app_flags: read" on learnings.learnings_app_flags;
drop policy if exists "learnings_app_flags: admin insert" on learnings.learnings_app_flags;
drop policy if exists "learnings_app_flags: admin update" on learnings.learnings_app_flags;
drop policy if exists "learnings_app_flags: admin delete" on learnings.learnings_app_flags;

create policy "learnings_profiles: owner" on learnings.learnings_profiles for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));
create policy "learnings_courses: owner" on learnings.learnings_courses for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));
create policy "learnings_user_settings: owner" on learnings.learnings_user_settings for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));

-- Rows that point at a course may only point at one of the caller's own courses.
create policy "learnings_item_states: owner" on learnings.learnings_item_states for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "learnings_custom_items: owner" on learnings.learnings_custom_items for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "learnings_sessions: owner" on learnings.learnings_sessions for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "learnings_game_results: owner" on learnings.learnings_game_results for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_sessions s where s.id = session_id and s.user_id = (select auth.uid()))
  );
create policy "learnings_lesson_progress: owner" on learnings.learnings_lesson_progress for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "learnings_achievements: owner" on learnings.learnings_achievements for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and (course_id is null
         or exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid())))
  );
create policy "learnings_test_results: owner" on learnings.learnings_test_results for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.learnings_courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );

create policy "learnings_app_flags: read" on learnings.learnings_app_flags for select to authenticated
  using (public.has_app('learnings'));
create policy "learnings_app_flags: admin insert" on learnings.learnings_app_flags for insert to authenticated
  with check (public.has_app('learnings') and (select learnings.learnings_is_admin()));
create policy "learnings_app_flags: admin update" on learnings.learnings_app_flags for update to authenticated
  using (public.has_app('learnings') and (select learnings.learnings_is_admin()))
  with check (public.has_app('learnings') and (select learnings.learnings_is_admin()));
create policy "learnings_app_flags: admin delete" on learnings.learnings_app_flags for delete to authenticated
  using (public.has_app('learnings') and (select learnings.learnings_is_admin()));

-- ---------------------------------------------------------------------------------------------------------------
-- RPCs

-- Community dashboard, non-competitive: aggregates over every user of the app, plus one card for each profile that
-- opted in (learnings_profiles.dashboard_opt_in). No emails, no user ids, no ranking: cards are ordered alphabetically by name.
-- "Words learned" = cards in review state. Recent achievements and languages are listed for opted-in profiles only.
create or replace function learnings.learnings_community_stats()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in'; end if;
  if not public.has_app('learnings') then raise exception 'no_access'; end if;
  return jsonb_build_object(
    'players', (select count(*) from learnings.learnings_profiles),
    'sessions_total', (select count(*) from learnings.learnings_sessions),
    'sessions_week', (select count(*) from learnings.learnings_sessions where started_at >= now() - interval '7 days'),
    'words_learned_week', (select count(*) from learnings.learnings_item_states
                            where state = 2 and last_review >= now() - interval '7 days'),
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object('lang', l.target_lang, 'learners', l.learners) order by l.target_lang)
      from (select target_lang, count(distinct user_id) as learners
              from learnings.learnings_courses where active group by target_lang) l), '[]'::jsonb),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'display_name', p.display_name,
        'languages', coalesce((select jsonb_agg(distinct c.target_lang) from learnings.learnings_courses c
                                where c.user_id = p.user_id and c.active), '[]'::jsonb),
        'words_learned', (select count(*) from learnings.learnings_item_states s where s.user_id = p.user_id and s.state = 2),
        'recent_achievements', coalesce((
          select jsonb_agg(a.achievement_id order by a.unlocked_at desc)
          from (select achievement_id, unlocked_at from learnings.learnings_achievements x
                 where x.user_id = p.user_id order by unlocked_at desc limit 5) a), '[]'::jsonb)
      ) order by lower(p.display_name), p.created_at)
      from learnings.learnings_profiles p where p.dashboard_opt_in), '[]'::jsonb)
  );
end $$;

-- Account deletion hook (platform convention, infra/README.md section 5). Every table already cascades from
-- auth.users; this removes the rows first so a deletion does not depend on that. Only the platform may call it.
create or replace function learnings.delete_account_data(uid uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from learnings.learnings_game_results where user_id = uid;
  delete from learnings.learnings_sessions where user_id = uid;
  delete from learnings.learnings_item_states where user_id = uid;
  delete from learnings.learnings_custom_items where user_id = uid;
  delete from learnings.learnings_lesson_progress where user_id = uid;
  delete from learnings.learnings_achievements where user_id = uid;
  delete from learnings.learnings_test_results where user_id = uid;
  delete from learnings.learnings_courses where user_id = uid;
  delete from learnings.learnings_user_settings where user_id = uid;
  delete from learnings.learnings_profiles where user_id = uid;
  update learnings.learnings_app_flags set updated_by = null where updated_by = uid;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Grants. Usage on the schema is for signed-in users only; anon gets nothing.

revoke all on schema learnings from public;
grant usage on schema learnings to authenticated;

revoke all on learnings.learnings_profiles, learnings.learnings_courses, learnings.learnings_item_states, learnings.learnings_custom_items,
  learnings.learnings_sessions, learnings.learnings_game_results, learnings.learnings_lesson_progress, learnings.learnings_achievements,
  learnings.learnings_test_results, learnings.learnings_user_settings, learnings.learnings_app_flags from anon;
grant select, insert, update, delete on learnings.learnings_profiles, learnings.learnings_courses, learnings.learnings_item_states,
  learnings.learnings_custom_items, learnings.learnings_sessions, learnings.learnings_game_results, learnings.learnings_lesson_progress,
  learnings.learnings_achievements, learnings.learnings_test_results, learnings.learnings_user_settings to authenticated;
grant select, insert, update, delete on learnings.learnings_app_flags to authenticated; -- writes are limited to admins by RLS

revoke all on function learnings.learnings_is_admin() from public, anon;
grant execute on function learnings.learnings_is_admin() to authenticated;
revoke all on function learnings.learnings_community_stats() from public, anon;
grant execute on function learnings.learnings_community_stats() to authenticated;
-- Takes any uid and bypasses RLS: only the platform's delete_my_account() (security definer, owner) may call it.
revoke all on function learnings.delete_account_data(uuid) from public, anon, authenticated;
