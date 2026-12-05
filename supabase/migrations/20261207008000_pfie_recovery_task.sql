-- Platform Updates (owner, 5 December 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE recovery: fixtures, result settlement and league tables',
  'Fixtures: unplayed matches with a 0-0 placeholder are no longer discarded. Results: competitions are read four at a time and rotate fairly, so one run covers the backlog; publisher spellings (Sporting CP, Al Qadsiah, Al Hazem) now match; espn.co.uk counts as ESPN. Standings: team names are found inside table cells and longer table pages are read. Verification rules are unchanged: single-publisher results are still held.',
  'PFIE / PUNT AI', 'in_progress', 'high', 80, 990
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 990);
