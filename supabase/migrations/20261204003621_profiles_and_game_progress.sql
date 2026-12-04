-- Phase 2: persistent player data for The Shattered Portal.
--
-- This migration reconciles the two player tables with the contracts in
-- skills/ARCHITECTURE.md. It is idempotent because the tables already existed
-- in the hosted project before migration history was established.
--
-- Allowed eras must stay in sync with src/lib/era.ts.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_check check (length(btrim(display_name)) > 0)
);

create table if not exists public.game_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_era text not null default 'intro',
  puzzle_solved boolean not null default false,
  unlocked_eras text[] not null default '{}',
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint game_progress_current_era_check check (
    current_era in ('intro', 'museum', '2006-2016', '2016-2026', '2026-2036', '2036-2046')
  ),
  constraint game_progress_unlocked_eras_check check (
    unlocked_eras <@ array['2006-2016', '2016-2026', '2026-2036', '2036-2046']::text[]
  )
);

-- Keep display names short enough for the UI and prevent whitespace-only names.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_display_name_length_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_display_name_length_check
      check (char_length(btrim(display_name)) between 1 and 50);
  end if;
end
$$;

alter table public.profiles enable row level security;
alter table public.game_progress enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users can read their own game progress" on public.game_progress;
drop policy if exists "Users can create their own game progress" on public.game_progress;
drop policy if exists "Users can update their own game progress" on public.game_progress;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Users can read their own game progress"
  on public.game_progress for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their own game progress"
  on public.game_progress for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own game progress"
  on public.game_progress for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Pin the search path on the shared timestamp trigger. The function only
-- assigns now(), so an empty search path is safe.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_game_progress_updated_at on public.game_progress;
create trigger set_game_progress_updated_at
  before update on public.game_progress
  for each row execute function public.set_updated_at();

comment on table public.profiles is
  'Player profiles. Rows are created by the auth.users insert trigger.';
comment on table public.game_progress is
  'Persistent game progress. Rows are created with the profile and updated at game milestones.';
