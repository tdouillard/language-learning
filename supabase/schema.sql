-- Learnings data model, in schema `learnings` of the shared Supabase project.
-- Needs the platform schema first (infra: supabase/ciam.sql, shared.sql): sign-in and account deletion live there, and
-- access comes from the token claim `app_access` (public.has_app / public.app_role).
-- Every row belongs to the user who created it; Row Level Security restricts access to the owner, and only to users
-- who have the `learnings` app. app_flags is readable by every user of the app and writable by its admins only.
-- Safe to run several times. Do not add begin/commit here.

do $$
begin
  if to_regprocedure('public.has_app(text)') is null or to_regprocedure('public.app_role(text)') is null then
    raise exception 'apply the platform schema first (infra supabase/ciam.sql): public.has_app(text) does not exist';
  end if;
end $$;

create schema if not exists learnings;

-- Administrator of this app: the token says so (app_access.learnings = 'admin').
create or replace function learnings.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.app_role('learnings') = 'admin', false)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Tables

create table if not exists learnings.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '',
  ui_lang text not null default 'en',
  dashboard_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists learnings.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_lang text not null,
  source_lang text not null,
  current_lesson text,
  started_at timestamptz not null default now(),
  active boolean not null default true,
  unique (user_id, target_lang, source_lang)
);
create index if not exists courses_user_idx on learnings.courses (user_id);

-- One row per (course, item): the FSRS card (ts-fsrs field names). Written in batches at the end of a session.
create table if not exists learnings.item_states (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.courses (id) on delete cascade,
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
create index if not exists item_states_due_idx on learnings.item_states (user_id, course_id, due);

-- Words added from the translator that are not in the course lexicon.
create table if not exists learnings.custom_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.courses (id) on delete cascade,
  lemma text not null,
  translation text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists custom_items_user_idx on learnings.custom_items (user_id, course_id);

create table if not exists learnings.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.courses (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  xp integer not null default 0,
  mode text not null default 'recommended' check (mode in ('recommended', 'manual', 'test'))
);
create index if not exists sessions_user_idx on learnings.sessions (user_id, started_at desc);

-- user_id is kept on the row so the policy needs no join.
create table if not exists learnings.game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references learnings.sessions (id) on delete cascade,
  game_id text not null,
  score integer not null default 0,
  accuracy numeric not null default 0,
  duration_ms integer not null default 0,
  item_results jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_results_user_idx on learnings.game_results (user_id, game_id);
create index if not exists game_results_session_idx on learnings.game_results (session_id);

create table if not exists learnings.lesson_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.courses (id) on delete cascade,
  lesson_id text not null,
  mastery numeric not null default 0,
  completed_at timestamptz,
  primary key (user_id, course_id, lesson_id)
);

-- course_id is null for achievements that are not tied to one course. A unique index (not a key) handles the null.
create table if not exists learnings.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  achievement_id text not null,
  course_id uuid references learnings.courses (id) on delete cascade,
  unlocked_at timestamptz not null default now()
);
create unique index if not exists achievements_unique_idx
  on learnings.achievements (user_id, achievement_id, coalesce(course_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists learnings.test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references learnings.courses (id) on delete cascade,
  taken_at timestamptz not null default now(),
  scores jsonb not null default '{}'::jsonb,
  cefr text not null default '',
  focus jsonb not null default '[]'::jsonb
);
create index if not exists test_results_user_idx on learnings.test_results (user_id, course_id, taken_at desc);

create table if not exists learnings.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists learnings.app_flags (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- Row Level Security

alter table learnings.profiles enable row level security;
alter table learnings.courses enable row level security;
alter table learnings.item_states enable row level security;
alter table learnings.custom_items enable row level security;
alter table learnings.sessions enable row level security;
alter table learnings.game_results enable row level security;
alter table learnings.lesson_progress enable row level security;
alter table learnings.achievements enable row level security;
alter table learnings.test_results enable row level security;
alter table learnings.user_settings enable row level security;
alter table learnings.app_flags enable row level security;

drop policy if exists "profiles: owner" on learnings.profiles;
drop policy if exists "courses: owner" on learnings.courses;
drop policy if exists "item_states: owner" on learnings.item_states;
drop policy if exists "custom_items: owner" on learnings.custom_items;
drop policy if exists "sessions: owner" on learnings.sessions;
drop policy if exists "game_results: owner" on learnings.game_results;
drop policy if exists "lesson_progress: owner" on learnings.lesson_progress;
drop policy if exists "achievements: owner" on learnings.achievements;
drop policy if exists "test_results: owner" on learnings.test_results;
drop policy if exists "user_settings: owner" on learnings.user_settings;
drop policy if exists "app_flags: read" on learnings.app_flags;
drop policy if exists "app_flags: admin insert" on learnings.app_flags;
drop policy if exists "app_flags: admin update" on learnings.app_flags;
drop policy if exists "app_flags: admin delete" on learnings.app_flags;

create policy "profiles: owner" on learnings.profiles for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));
create policy "courses: owner" on learnings.courses for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));
create policy "user_settings: owner" on learnings.user_settings for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (public.has_app('learnings') and user_id = (select auth.uid()));

-- Rows that point at a course may only point at one of the caller's own courses.
create policy "item_states: owner" on learnings.item_states for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "custom_items: owner" on learnings.custom_items for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "sessions: owner" on learnings.sessions for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "game_results: owner" on learnings.game_results for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.sessions s where s.id = session_id and s.user_id = (select auth.uid()))
  );
create policy "lesson_progress: owner" on learnings.lesson_progress for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );
create policy "achievements: owner" on learnings.achievements for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and (course_id is null
         or exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid())))
  );
create policy "test_results: owner" on learnings.test_results for all to authenticated
  using (public.has_app('learnings') and user_id = (select auth.uid()))
  with check (
    public.has_app('learnings') and user_id = (select auth.uid())
    and exists (select 1 from learnings.courses c where c.id = course_id and c.user_id = (select auth.uid()))
  );

create policy "app_flags: read" on learnings.app_flags for select to authenticated
  using (public.has_app('learnings'));
create policy "app_flags: admin insert" on learnings.app_flags for insert to authenticated
  with check (public.has_app('learnings') and (select learnings.is_admin()));
create policy "app_flags: admin update" on learnings.app_flags for update to authenticated
  using (public.has_app('learnings') and (select learnings.is_admin()))
  with check (public.has_app('learnings') and (select learnings.is_admin()));
create policy "app_flags: admin delete" on learnings.app_flags for delete to authenticated
  using (public.has_app('learnings') and (select learnings.is_admin()));

-- ---------------------------------------------------------------------------------------------------------------
-- RPCs

-- Community dashboard, non-competitive: aggregates over every user of the app, plus one card for each profile that
-- opted in (profiles.dashboard_opt_in). No emails, no user ids, no ranking: cards are ordered alphabetically by name.
-- "Words learned" = cards in review state. Recent achievements and languages are listed for opted-in profiles only.
create or replace function learnings.community_stats()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in'; end if;
  if not public.has_app('learnings') then raise exception 'no_access'; end if;
  return jsonb_build_object(
    'players', (select count(*) from learnings.profiles),
    'sessions_total', (select count(*) from learnings.sessions),
    'sessions_week', (select count(*) from learnings.sessions where started_at >= now() - interval '7 days'),
    'words_learned_week', (select count(*) from learnings.item_states
                            where state = 2 and last_review >= now() - interval '7 days'),
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object('lang', l.target_lang, 'learners', l.learners) order by l.target_lang)
      from (select target_lang, count(distinct user_id) as learners
              from learnings.courses where active group by target_lang) l), '[]'::jsonb),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'display_name', p.display_name,
        'languages', coalesce((select jsonb_agg(distinct c.target_lang) from learnings.courses c
                                where c.user_id = p.user_id and c.active), '[]'::jsonb),
        'words_learned', (select count(*) from learnings.item_states s where s.user_id = p.user_id and s.state = 2),
        'recent_achievements', coalesce((
          select jsonb_agg(a.achievement_id order by a.unlocked_at desc)
          from (select achievement_id, unlocked_at from learnings.achievements x
                 where x.user_id = p.user_id order by unlocked_at desc limit 5) a), '[]'::jsonb)
      ) order by lower(p.display_name), p.created_at)
      from learnings.profiles p where p.dashboard_opt_in), '[]'::jsonb)
  );
end $$;

-- Account deletion hook (platform convention, infra/README.md section 5). Every table already cascades from
-- auth.users; this removes the rows first so a deletion does not depend on that. Only the platform may call it.
create or replace function learnings.delete_account_data(uid uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from learnings.game_results where user_id = uid;
  delete from learnings.sessions where user_id = uid;
  delete from learnings.item_states where user_id = uid;
  delete from learnings.custom_items where user_id = uid;
  delete from learnings.lesson_progress where user_id = uid;
  delete from learnings.achievements where user_id = uid;
  delete from learnings.test_results where user_id = uid;
  delete from learnings.courses where user_id = uid;
  delete from learnings.user_settings where user_id = uid;
  delete from learnings.profiles where user_id = uid;
  update learnings.app_flags set updated_by = null where updated_by = uid;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Grants. Usage on the schema is for signed-in users only; anon gets nothing.

revoke all on schema learnings from public;
grant usage on schema learnings to authenticated;

revoke all on learnings.profiles, learnings.courses, learnings.item_states, learnings.custom_items,
  learnings.sessions, learnings.game_results, learnings.lesson_progress, learnings.achievements,
  learnings.test_results, learnings.user_settings, learnings.app_flags from anon;
grant select, insert, update, delete on learnings.profiles, learnings.courses, learnings.item_states,
  learnings.custom_items, learnings.sessions, learnings.game_results, learnings.lesson_progress,
  learnings.achievements, learnings.test_results, learnings.user_settings to authenticated;
grant select, insert, update, delete on learnings.app_flags to authenticated; -- writes are limited to admins by RLS

revoke all on function learnings.is_admin() from public, anon;
grant execute on function learnings.is_admin() to authenticated;
revoke all on function learnings.community_stats() from public, anon;
grant execute on function learnings.community_stats() to authenticated;
-- Takes any uid and bypasses RLS: only the platform's delete_my_account() (security definer, owner) may call it.
revoke all on function learnings.delete_account_data(uuid) from public, anon, authenticated;
