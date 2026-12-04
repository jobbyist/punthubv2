-- Platform Updates: PUNT AI 1.3.1 plan awaiting approval; write-up payment decided by the owner (4 Dec).
update public.platform_implementation_tasks
set description = 'Parallel and Gemini write-up with citations, generated once per match and cached. Paid with Pay-As-You-Go credits or within Puntr Pro fair use (owner, 4 December). Part of the 1.3.1 plan.'
where title = 'Deep Analytics: researched match write-up';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select v.title, v.description, 'PUNT AI updates', 'planned', 'high', 0, v.sort_order
from (values
  ('PUNT AI 1.3.1: owner approval of the plan', 'Plan drafted from the design mock-up. Nothing is built until the owner approves it.', -585),
  ('PUNT AI 1.3.1: match-aware chat, Ask PUNT AI sheet, drawer and notch', 'Hero, quick questions, Vaul bottom sheet, analytics drawer restyle, notch behaviour, /punt-ai page.', -584),
  ('PUNT AI 1.3.1: contextual actions', 'Rules-based calls to action on first-party data, with frequency limits and admin figures.', -583),
  ('PUNT AI 1.3.1: sponsored units in chat', 'Separate labelled units with eligibility and frequency rules, off by default. Needs partner and legal decisions.', -582)
) as v(title, description, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
