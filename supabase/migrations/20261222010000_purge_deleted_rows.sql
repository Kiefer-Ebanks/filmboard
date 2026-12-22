-- File: 20261222010000_purge_deleted_rows.sql
-- Permanently removes deleted rows from the cloud database once they're old,
-- so the database doesn't keep growing (for example after switching a
-- roadmap's template, which removes the untouched template beats).
--
-- Why not remove them straight away? When you delete something, the app
-- uploads a "deletion marker" (deleted = true). Your other devices see the
-- marker on their next sync and remove their own copy. If the row vanished
-- at once, a phone that was offline at the time would never hear about the
-- delete and would keep the beat forever. So markers stay for 30 days, then
-- a daily job removes them for good. (Each device already removes its own
-- copy as soon as the delete has synced.)
--
-- How to run it: Supabase > SQL Editor > New query, paste this file, Run.
-- If the first line gives a permission error, turn on Cron instead in
-- Integrations > Cron, then run the file again.

-- =============================================================================
-- 1. Turn on pg_cron, Postgres's built-in job scheduler (free on Supabase)
-- =============================================================================

create extension if not exists pg_cron with schema pg_catalog;

-- =============================================================================
-- 2. The clean-up itself
-- =============================================================================

-- Deletes rows marked deleted more than 30 days ago (synced_at is when the
-- server got the delete). Notes go first, then beats, then ideas, because of
-- how they point at each other. Deleting an idea for good also removes its
-- beats and notes (the "on delete cascade" in the table definitions).
-- Returns how many rows were removed, which shows in the job's history.
create or replace function public.purge_deleted_rows()
returns integer
language plpgsql
security definer -- runs with the owner's rights, so it can delete despite the security rules
set search_path = public
as $$
declare
  removed integer := 0;
  n integer;
begin
  delete from public.notes where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.beats where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  delete from public.ideas where deleted and synced_at < now() - interval '30 days';
  get diagnostics n = row_count; removed := removed + n;

  return removed;
end;
$$;

-- Only the scheduler (running as the database owner) may call it; the app can't.
revoke execute on function public.purge_deleted_rows() from public, anon, authenticated;

-- =============================================================================
-- 3. Run it every day at 04:00 UTC
-- =============================================================================
-- cron.schedule with a job name replaces any older job of the same name, so
-- running this file twice is harmless. See runs in Integrations > Cron.

select cron.schedule('purge-deleted-rows', '0 4 * * *', 'select public.purge_deleted_rows()');
