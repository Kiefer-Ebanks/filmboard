-- File: 20261224040000_phase5_scripts.sql
-- Phase 5 migration: scene drafts.
--   scripts - one draft of a scene's writing: a screenplay (a list of lines)
--             for films, or prose for short stories
-- Scenes also remember which of their drafts counts. And the daily clean-up
-- job learns the new table.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 5. It only ADDS things, so it's safe to run
-- while the phase 4 app is live.

create table public.scripts (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete cascade,

  position double precision not null default 0, -- order of the drafts on the scene
  title text not null default '', -- e.g. "Draft 1"
  -- The screenplay: a list of lines like
  --   {"id": "...", "type": "dialogue", "text": "Get out of the water!", "characterId": null}
  lines jsonb not null default '[]',
  prose text not null default '', -- the draft for a short story

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index scripts_user_synced_at on public.scripts (user_id, synced_at);

create trigger scripts_sync_stamp
  before insert or update on public.scripts
  for each row execute function public.sync_stamp(); -- same helper as the other tables

-- Which draft counts for each scene. No link rule here on purpose: a scene
-- can reach the cloud a moment before its new draft does.
alter table public.scenes add column if not exists script_id uuid;

-- Security rules: only your own rows, like every other table.
alter table public.scripts enable row level security;
grant select, insert, update on public.scripts to authenticated;
create policy "Read own scripts" on public.scripts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own scripts" on public.scripts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own scripts" on public.scripts
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The daily clean-up job also removes old deleted drafts.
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
