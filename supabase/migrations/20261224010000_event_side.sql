-- File: 20261224010000_event_side.sql
-- Phase 2 follow-up: each timeline event remembers which side of the line
-- its card sits on (above or below), so the desktop timeline can put cards
-- on both sides and take less room.
--
-- How to run it: Supabase > SQL Editor > New query, paste this file, Run.
-- Run it AFTER 20261224000000_phase2_events_moodboards.sql. "if not exists"
-- makes it safe to run more than once.

alter table public.events
  add column if not exists side text not null default 'above'
  check (side in ('above', 'below'));
