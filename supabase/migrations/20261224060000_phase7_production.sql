-- File: 20261224060000_phase7_production.sql
-- Phase 7 migration: the production pack (films).
--   shots - a scene's shot list, each shot with an optional storyboard frame
--   props - things the story needs on set; scenes list the ones they use
-- And the daily clean-up job learns the new tables.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 7. It only ADDS things, so it's safe to run
-- while the phase 6 app is live.

create table public.props (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0,
  name text not null default '',
  notes text not null default '',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create table public.shots (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete cascade,

  position double precision not null default 0, -- order within the scene
  size text not null default '', -- WS, MS, CU...
  angle text not null default '',
  movement text not null default '',
  lens text not null default '',
  description text not null default '',
  character_ids jsonb not null default '[]', -- who's in the shot
  image text not null default '', -- the storyboard frame, as a data URL
  strokes jsonb not null default '[]', -- its sketch strokes
  done boolean not null default false, -- shot on the day

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

-- The props each scene needs (a list of prop ids, like its cast).
alter table public.scenes add column if not exists prop_ids jsonb not null default '[]';

create index props_user_synced_at on public.props (user_id, synced_at);
create index shots_user_synced_at on public.shots (user_id, synced_at);

create trigger props_sync_stamp
  before insert or update on public.props
  for each row execute function public.sync_stamp(); -- same helper as the other tables
create trigger shots_sync_stamp
  before insert or update on public.shots
  for each row execute function public.sync_stamp();

-- Security rules: only your own rows, like every other table.
alter table public.props enable row level security;
alter table public.shots enable row level security;
grant select, insert, update on public.props, public.shots to authenticated;

create policy "Read own props" on public.props
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own props" on public.props
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own props" on public.props
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Read own shots" on public.shots
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own shots" on public.shots
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own shots" on public.shots
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The daily clean-up job also removes old deleted shots and props.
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
    'shots', 'props', 'revision_notes', 'snapshots',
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
