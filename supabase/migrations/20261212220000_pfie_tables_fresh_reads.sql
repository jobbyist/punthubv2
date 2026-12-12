-- Platform Updates row for the 12 December PFIE follow-up (no schema change).
update public.platform_implementation_tasks
set status = 'completed', progress = 100, updated_at = now()
where sort_order = 1000;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: league tables, fresher result pages and Banyana coverage',
  'League tables failed when the model left optional fields empty; result pages were read from hours-old copies; Banyana Banyana matches were never searched for. Built; awaiting owner merge and a matchday check.',
  'PFIE / PUNT AI', 'in_progress', 'high', 80, 1010
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1010);
