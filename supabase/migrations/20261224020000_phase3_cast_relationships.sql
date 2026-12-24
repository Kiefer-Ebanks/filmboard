-- File: 20261224020000_phase3_cast_relationships.sql
-- Phase 3 migration: four new tables for the cast and how they connect.
--   characters            - the people in each story, with their profiles and portraits
--   event_participants    - which characters take part in which timeline event
--   relationships         - lines between two characters on the relationship board
--   relationship_changes  - a relationship turning into something else at an event
-- It also teaches the daily clean-up job about the new tables.
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE merging phase 3. It only ADDS things, so it's safe to run
-- while the phase 2 app is live.

-- =============================================================================
-- 1. Characters
-- =============================================================================

create table public.characters (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  position double precision not null default 0, -- order in the cast list
  name text not null default '',
  role text not null default '', -- protagonist, antagonist, mentor... or your own word
  color text not null default '#5b5bd6', -- their colour on the arc timeline and relationship board
  description text not null default '',
  want text not null default '',
  need text not null default '',
  flaw text not null default '', -- flaw or wound
  secret text not null default '',
  voice text not null default '', -- how they talk
  arc_start text not null default '',
  arc_end text not null default '',
  portrait text not null default '', -- a small picture, "data:image/jpeg;base64,..."
  portrait_strokes jsonb not null default '[]', -- the drawing's strokes, so it stays editable
  board_x double precision, -- where the portrait sits on the relationship board
  board_y double precision,

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index characters_user_synced_at on public.characters (user_id, synced_at);

create trigger characters_sync_stamp
  before insert or update on public.characters
  for each row execute function public.sync_stamp(); -- same helper as ideas (first migration)

-- =============================================================================
-- 2. Event participants: a character taking part in a timeline event
-- =============================================================================

create table public.event_participants (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,

  arc_note text not null default '', -- how this moment changes them, e.g. "breaks"
  emotion double precision check (emotion between -5 and 5), -- optional; draws the arc's rise and fall

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index event_participants_user_synced_at on public.event_participants (user_id, synced_at);

create trigger event_participants_sync_stamp
  before insert or update on public.event_participants
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 3. Relationships and how they change
-- =============================================================================

create table public.relationships (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  from_id uuid not null references public.characters (id) on delete cascade,
  to_id uuid not null references public.characters (id) on delete cascade,

  type text not null default 'friends', -- family, love, friends, allies, rivals, enemies, mentor, secret, or your own
  note text not null default '',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index relationships_user_synced_at on public.relationships (user_id, synced_at);

create trigger relationships_sync_stamp
  before insert or update on public.relationships
  for each row execute function public.sync_stamp();

create table public.relationship_changes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade, -- the moment it changes

  type text not null default '', -- what it becomes
  note text not null default '',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index relationship_changes_user_synced_at on public.relationship_changes (user_id, synced_at);

create trigger relationship_changes_sync_stamp
  before insert or update on public.relationship_changes
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 4. Security rules: same pattern as the other tables, only your own rows
-- =============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['characters', 'event_participants', 'relationships', 'relationship_changes'] loop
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
-- 5. The daily clean-up job also removes old deleted rows from the new tables
-- =============================================================================

-- Same as before, with the new tables added. Tables that point at others go
-- first (a relationship change points at a relationship, and so on).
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
  foreach t in array array[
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
