-- File: 20261222000000_phase1_premise_beats_notes.sql
-- Phase 1 migration: premise fields and pin/archive on ideas, plus two new
-- tables: beats (the story roadmap) and notes (quick add and the inbox).
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it BEFORE the phase 1 app goes live: the new app sends these new
-- columns, and until they exist its sync shows an error (nothing is lost; the
-- changes wait on the device and go through once this has run).
-- It only ADDS things, so it's safe to run while the phase 0 app is live.

-- =============================================================================
-- 1. New fields on ideas
-- =============================================================================

alter table public.ideas
  add column theme text not null default '', -- what the story is really about
  add column genre text not null default '',
  add column central_question text not null default '', -- the question the ending answers
  add column pinned boolean not null default false, -- shown first on the home screen
  add column archived boolean not null default false; -- hidden unless "Show archived" is on

-- =============================================================================
-- 2. Beats: the turning points on an idea's roadmap
-- =============================================================================

create table public.beats (
  id uuid primary key, -- made on the device, like every synced table
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,

  act text not null default '', -- the group the beat sits in, e.g. "Act 1" or "Departure"
  position double precision not null default 0, -- sort order; decimals let us drop a beat between two others
  title text not null default '',
  summary text not null default '',
  prompt text not null default '', -- guidance from the template, shown as a hint
  status text not null default 'planned' check (status in ('planned', 'drafting', 'done')),

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index beats_user_synced_at on public.beats (user_id, synced_at);

create trigger beats_sync_stamp
  before insert or update on public.beats
  for each row execute function public.sync_stamp(); -- same helper as ideas (first migration)

-- =============================================================================
-- 3. Notes: quick thoughts from the + button. A note with no idea is in the Inbox.
-- =============================================================================

create table public.notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid references public.ideas (id) on delete cascade, -- null = in the Inbox
  beat_id uuid references public.beats (id) on delete set null, -- optional: filed to one beat

  body text not null default '',

  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default clock_timestamp()
);

create index notes_user_synced_at on public.notes (user_id, synced_at);

create trigger notes_sync_stamp
  before insert or update on public.notes
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 4. Security rules: same pattern as ideas, only your own rows
-- =============================================================================

alter table public.beats enable row level security;
alter table public.notes enable row level security;

grant select, insert, update on public.beats to authenticated;
grant select, insert, update on public.notes to authenticated;

create policy "Read own beats" on public.beats for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own beats" on public.beats for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own beats" on public.beats for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Read own notes" on public.notes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own notes" on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own notes" on public.notes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
