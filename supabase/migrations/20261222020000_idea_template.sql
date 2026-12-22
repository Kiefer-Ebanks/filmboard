-- File: 20261222020000_idea_template.sql
-- Remembers which roadmap template each idea uses, so "Change template" can
-- highlight the current one. Empty text means "started blank" or "not known".
--
-- How to run it: Supabase > SQL Editor > New query, paste this file, Run.
-- Run it before merging; it only adds a column, so it's safe while the app is live.

alter table public.ideas
  add column template_id text not null default ''; -- e.g. 'save-the-cat' (see src/data/templates.ts)
