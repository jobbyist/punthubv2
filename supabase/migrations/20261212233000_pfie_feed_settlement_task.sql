-- Platform Updates row for fast settlement from the scoreboard feed (no schema change).
update public.platform_implementation_tasks
set status = 'completed', progress = 100, updated_at = now()
where sort_order = 1020;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: fast settlement from the scoreboard feed',
  'A final score printed by ESPN''s scoreboard feed (checked in code) settles on its own unless an official or trusted source gives a different score or reports a postponement. Kick-offs and tables keep the two-source rule. Member copy and legal changelog updated.',
  'PFIE / PUNT AI', 'in_progress', 'high', 85, 1030
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1030);
