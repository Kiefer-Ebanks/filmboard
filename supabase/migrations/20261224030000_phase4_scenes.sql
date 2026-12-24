-- File: 20261224030000_phase4_scenes.sql
-- Phase 4 migration: scenes and the things they connect to.
--   locations       - places scenes happen (INT/EXT, a photo, notes)
--   threads         - subplots (A-story, B-story...) that scenes and events can be tagged with
--   scenes          - the story in telling order, linked to a beat, a location,
--                     the cast, timeline events and threads
--   scene_pictures  - reference sketches and photos on a scene
-- Events also get a list of threads. And the daily clean-up job learns the new tables.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 4. It only ADDS things, so it's safe to run
-- while the phase 3 app is live.

-- =============================================================================
-- 1. Locations
-- =============================================================================

create table public.locations (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0,
  name text not null default '',
  setting text not null default 'INT' check (setting in ('INT', 'EXT', 'INT/EXT')),
  description text not null default '',
  photo text not null default '', -- a reference picture, "data:image/jpeg;base64,..."

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

-- =============================================================================
-- 2. Threads (subplots)
-- =============================================================================

create table public.threads (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0,
  name text not null default '',
  color text not null default '#d6455b',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

-- Events can belong to threads too. A list of thread ids, like the scenes' lists below.
alter table public.events add column if not exists thread_ids jsonb not null default '[]';

-- =============================================================================
-- 3. Scenes
-- =============================================================================

create table public.scenes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0, -- telling order: the order the audience sees things
  title text not null default '',
  summary text not null default '', -- what happens
  why_it_matters text not null default '', -- how it connects to the wider story
  status text not null default 'idea' check (status in ('idea', 'outlined', 'drafted', 'revised', 'locked')),
  -- If the beat or location is deleted, the scene just loses the link.
  beat_id uuid references public.beats (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  time_of_day text not null default '', -- DAY, NIGHT, CONTINUOUS...
  -- Lists of ids. The app skips any id it can't find, so deleting a
  -- character, event or thread needs no clean-up here.
  character_ids jsonb not null default '[]',
  event_ids jsonb not null default '[]',
  thread_ids jsonb not null default '[]',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

-- =============================================================================
-- 4. Scene reference pictures
-- =============================================================================

create table public.scene_pictures (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete cascade,

  position double precision not null default 0,
  image text not null default '', -- "data:image/jpeg;base64,..."
  strokes jsonb not null default '[]', -- a sketch's strokes, so it stays editable
  caption text not null default '',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

-- =============================================================================
-- 5. Sync index, sync stamp and security rules for each new table
--    (same pattern as the other tables: only your own rows)
-- =============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['locations', 'threads', 'scenes', 'scene_pictures'] loop
    execute format('create index %I on public.%I (user_id, synced_at)', t || '_user_synced_at', t);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.sync_stamp()',
      t || '_sync_stamp', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format(
      'create policy "Read own %s" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t, t);
    execute format(
      'create policy "Add own %s" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t, t);
    execute format(
      'create policy "Change own %s" on public.%I for update to authenticated '
      'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t, t);
  end loop;
end;
$$;

-- =============================================================================
-- 6. The daily clean-up job also removes old deleted rows from the new tables
-- =============================================================================

create or replace function public.purge_deleted_rows()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer := 0;
  n integer;
  t text;
begin
  -- Tables that point at others go first.
  foreach t in array array[
    'scene_pictures', 'scenes', 'locations', 'threads',
    'relationship_changes', 'relationships', 'event_participants', 'characters',
    'moodboard_files', 'moodboards', 'events', 'notes', 'beats', 'ideas'
  ] loop
    execute format('delete from public.%I where deleted and synced_at < now() - interval ''30 days''', t);
    get diagnostics n = row_count;
    removed := removed + n;
  end loop;
  return removed;
end;
$$;

revoke execute on function public.purge_deleted_rows() from public, anon, authenticated;
