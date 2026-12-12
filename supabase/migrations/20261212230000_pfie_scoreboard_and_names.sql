-- PFIE loose ends (12 Dec 2026). No schema change.
-- 1. The stored La Liga table carried the official site's crest codes ("ATM Atlético de Madrid"). Members saw
--    them. Strip the three-letter code; matching already ignores it, so the next table compares cleanly.
update public.league_standings
set team = regexp_replace(team, '^[A-Z]{3}\s+', '')
where competition = 'La Liga' and team ~ '^[A-Z]{3}\s+\S';

-- 2. Platform Updates.
update public.platform_implementation_tasks
set status = 'completed', progress = 100, updated_at = now()
where sort_order = 1010;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: scoreboard source, club-name matching, table fixes',
  'Results runs read pre-match pages and found no finals; ESPN''s scoreboard is now read as one trusted source (two-source rule unchanged). Numbered club names (Bayer 04, Mainz 05, Paderborn 07) and ESPN''s "Deportivo" no longer fail table checks; La Liga crest codes removed from stored names; clearer position errors.',
  'PFIE / PUNT AI', 'in_progress', 'high', 85, 1020
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1020);
