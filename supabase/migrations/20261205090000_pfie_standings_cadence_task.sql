-- Platform Updates (owner, 5 December 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: slower standings refresh to stretch the Parallel budget',
  'Standings refresh every 24 hours for priority leagues and 48 hours for the rest; a confirmed result still refreshes a table early. Watch Parallel spend for a week.',
  'PFIE / PUNT AI', 'completed', 'high', 100, 945
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 945);
