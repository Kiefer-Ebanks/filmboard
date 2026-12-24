-- File: 20261224070000_shot_names.sql
-- Lets you name a shot yourself ("2", "3B"...) instead of its automatic
-- number. Empty means "use the automatic number" (1A, 1B...).
--
-- How to run it: Supabase > SQL Editor > New query, paste this whole file, Run.
-- Run it AFTER 20261224060000_phase7_production.sql (it changes the shots
-- table that file makes), and before merging phase 7. Safe to run twice.

alter table public.shots add column if not exists label text not null default '';
