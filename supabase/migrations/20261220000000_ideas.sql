-- File: 20261220000000_ideas.sql
-- First database migration: the ideas table, its sync helpers and its security rules.
--
-- How to run it: open your Supabase project > SQL Editor > New query, paste
-- this whole file and press Run. (Or, with the Supabase CLI: `supabase db push`.)
-- Migrations run in filename order; later phases add new files, never edit old ones.

-- =============================================================================
-- 1. Shared sync helpers (used by every synced table, now and in later phases)
-- =============================================================================

-- Runs before every insert or update on a synced table.
--   * Sets synced_at to the exact time the server received the row. The app
--     asks "what changed since my last sync?" using this column, so it catches
--     changes from every device, whatever their own clocks say.
--   * Last write wins: if an update arrives that is OLDER than what's stored
--     (by updated_at), the stored row is kept. This protects a newer edit from
--     one device being overwritten by a slow, older one from another.
create or replace function public.sync_stamp()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old; -- keep the newer row that's already here
  end if;
  -- clock_timestamp() is the real current time (now() would be the start of
  -- the transaction, which can be slightly earlier).
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- =============================================================================
-- 2. The ideas table
-- =============================================================================

create table public.ideas (
  -- The id is made on the device (a UUID), so ideas created offline keep
  -- their id when they reach the server.
  id uuid primary key,
  -- Whose idea this is. Filled in automatically with the logged-in user's id.
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,

  title text not null default '',
  logline text not null default '',
  format text not null default 'short_film'
    check (format in ('short_film', 'feature_film', 'short_story')),
  stage text not null default 'capture'
    check (stage in ('capture', 'premise', 'roadmap', 'timeline', 'cast', 'scenes', 'script', 'revise')),

  -- Sync bookkeeping (see sync_stamp above and src/data/sync.ts in the app).
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted boolean not null default false, -- soft delete, so deletes sync too
  synced_at timestamptz not null default clock_timestamp()
);

-- Makes "rows changed since X for this user" fast.
create index ideas_user_synced_at on public.ideas (user_id, synced_at);

create trigger ideas_sync_stamp
  before insert or update on public.ideas
  for each row execute function public.sync_stamp();

-- =============================================================================
-- 3. Security rules (Row Level Security)
-- =============================================================================
-- The app talks to the database directly with the public "publishable" key,
-- which anyone could find in the app's code. That's safe ONLY because of these
-- rules: with RLS on, a request can touch a row only if the policy allows it,
-- and every policy below says "only rows where user_id is the logged-in user".
-- Someone with the public key but without your password sees nothing.

alter table public.ideas enable row level security;

-- Let logged-in users reach the table at all (the policies below then narrow
-- it to their own rows). Supabase usually grants this by default; saying it
-- here makes sure. Logged-out visitors ("anon") get no access.
grant select, insert, update on public.ideas to authenticated;

create policy "Read own ideas" on public.ideas
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Add own ideas" on public.ideas
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Change own ideas" on public.ideas
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No delete policy on purpose: the app never truly deletes, it sets deleted = true.
