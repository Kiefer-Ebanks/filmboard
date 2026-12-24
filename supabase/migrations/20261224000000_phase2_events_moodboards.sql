-- File: 20261224000000_phase2_events_moodboards.sql
-- Phase 2 migration: three new tables, for the story timeline and mood boards.
--   events           - things that happen in the story world, in story order
--   moodboards       - one Excalidraw canvas per idea (its shapes and text)
--   moodboard_files  - the pictures pasted onto a mood board
-- It also teaches the daily clean-up job about the new tables.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 2. It only ADDS things, so it's safe to run
-- while the phase 1 app is live.

-- =============================================================================
-- 1. Events: the story timeline
-- =============================================================================

create table public.events (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0, -- story order; decimals let us drop an event between two others
  title text not null default '',
  summary text not null default '',
  story_time text not null default '', -- a free label: "Day 3", "Ten years earlier", "1994"
  offscreen boolean not null default false, -- happens, but the audience never sees it

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index events_user_synced_at on public.events (user_id, synced_at);

create trigger events_sync_stamp
  before insert or update on public.events
  for each row execute function public.sync_stamp(); -- same helper as ideas (first migration)

-- =============================================================================
-- 2. Mood boards: one per idea. The board's id is the idea's id.
-- =============================================================================

create table public.moodboards (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  elements jsonb not null default '[]', -- the shapes, text and picture boxes, as Excalidraw saves them
  background text not null default '#ffffff', -- canvas colour

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index moodboards_user_synced_at on public.moodboards (user_id, synced_at);

create trigger moodboards_sync_stamp
  before insert or update on public.moodboards
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 3. Mood board pictures, kept apart from the board so moving a box doesn't
--    re-send every picture.
-- =============================================================================

create table public.moodboard_files (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  file_id text not null, -- Excalidraw's name for the picture; the picture box points at it
  mime_type text not null default '',
  data_url text not null default '', -- the picture itself, "data:image/jpeg;base64,..."

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index moodboard_files_user_synced_at on public.moodboard_files (user_id, synced_at);

create trigger moodboard_files_sync_stamp
  before insert or update on public.moodboard_files
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 4. Security rules: same pattern as the other tables, only your own rows
-- =============================================================================

alter table public.events enable row level security;
alter table public.moodboards enable row level security;
alter table public.moodboard_files enable row level security;

grant select, insert, update on public.events to authenticated;
grant select, insert, update on public.moodboards to authenticated;
grant select, insert, update on public.moodboard_files to authenticated;

create policy "Read own events" on public.events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own events" on public.events for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own events" on public.events for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Read own mood boards" on public.moodboards for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own mood boards" on public.moodboards for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own mood boards" on public.moodboards for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Read own mood board pictures" on public.moodboard_files for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own mood board pictures" on public.moodboard_files for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own mood board pictures" on public.moodboard_files for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- =============================================================================
-- 5. The daily clean-up job also removes old deleted events, boards and pictures
-- =============================================================================

-- Same as in 20261222010000_purge_deleted_rows.sql, with the new tables added
-- at the top (they point at ideas, so they go before ideas).
create or replace function public.purge_deleted_rows()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer := 0;
  n integer;
begin
  delete from public.moodboard_files where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.moodboards where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.events where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.notes where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.beats where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.ideas where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  return removed;
end;
$$;

revoke execute on function public.purge_deleted_rows() from public, anon, authenticated;
