-- File: 20261224050000_phase6_revisions.sql
-- Phase 6 migration: revision tools.
--   snapshots      - a saved copy of a draft, to compare with or roll back to
--   revision_notes - notes to yourself about what to fix, on the idea, a
--                    scene, or one line of a draft
-- And the daily clean-up job learns the new tables.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 6. It only ADDS things, so it's safe to run
-- while the phase 5 app is live.

create table public.snapshots (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete cascade,
  -- The draft it was taken from. No link rule on purpose: the snapshot is
  -- kept even if that draft is deleted, so it can bring the draft back.
  script_id uuid not null,

  name text not null default '',
  lines jsonb not null default '[]', -- the screenplay lines at the time
  prose text not null default '', -- or the prose

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create table public.revision_notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  scene_id uuid references public.scenes (id) on delete cascade, -- empty = about the whole idea
  -- The draft and line the note is on, if any. No link rules: the line lives
  -- inside the draft's "lines" list, and the note stays if the draft goes.
  script_id uuid,
  line_id uuid,
  quote text not null default '', -- the words the note is on

  text text not null default '',
  done boolean not null default false,

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index snapshots_user_synced_at on public.snapshots (user_id, synced_at);
create index revision_notes_user_synced_at on public.revision_notes (user_id, synced_at);

create trigger snapshots_sync_stamp
  before insert or update on public.snapshots
  for each row execute function public.sync_stamp(); -- same helper as the other tables
create trigger revision_notes_sync_stamp
  before insert or update on public.revision_notes
  for each row execute function public.sync_stamp();

-- Security rules: only your own rows, like every other table.
alter table public.snapshots enable row level security;
alter table public.revision_notes enable row level security;
grant select, insert, update on public.snapshots, public.revision_notes to authenticated;

create policy "Read own snapshots" on public.snapshots
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own snapshots" on public.snapshots
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own snapshots" on public.snapshots
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Read own revision notes" on public.revision_notes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own revision notes" on public.revision_notes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own revision notes" on public.revision_notes
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The daily clean-up job also removes old deleted snapshots and notes.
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
    'revision_notes', 'snapshots',
    'scripts', 'scene_pictures', 'scenes', 'locations', 'threads',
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
