insert into public.platform_implementation_tasks (title, status, category, priority, progress, sort_order, description, due_date, completed_at)
select 'Smaller AI account tag and less AI participant copy', 'completed', 'Task A: December engagement', 'medium', 100, -684,
  'Owner decision 5 December. AI accounts stay identified.', '2026-12-05', now()
where not exists (select 1 from public.platform_implementation_tasks where title = 'Smaller AI account tag and less AI participant copy');
