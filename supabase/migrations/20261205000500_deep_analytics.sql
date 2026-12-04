-- Deep Analytics from recorded results: Terms version and Platform Updates.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-04-deep-analytics', now(), '/terms')
on conflict do nothing;

update public.platform_implementation_tasks
set status = 'completed', progress = 100, completed_at = now(),
    description = 'Confidence Score, Algorithmic Read and model analysis from recorded results (fixed, tested method) for signed-in members on upcoming football.'
where title = 'Wire Deep Analytics to the PUNT AI research framework';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select v.title, v.description, 'PUNT AI updates', 'planned', 'medium', 0, v.sort_order
from (values
  ('Deep Analytics: researched match write-up', 'Parallel and Gemini write-up with citations, cached per match. Needs the owner decision on who pays.', -587),
  ('Deep Analytics: back-test the goals method', 'Measure the Algorithmic Read and Confidence Score against settled results before tuning.', -586)
) as v(title, description, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
