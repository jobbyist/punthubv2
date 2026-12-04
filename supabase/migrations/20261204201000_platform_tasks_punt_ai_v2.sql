-- Platform Updates tracking for PUNT AI v2 (owner, 4 December 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order, completed_at)
select v.title, v.description, 'PFIE / PUNT AI', v.status, 'high', v.progress, v.sort_order,
       case when v.status = 'completed' then now() end
from (values
  ('PUNT AI v2: new identity, interface and personalised prompts',
   'Logo and icon, redesigned tab, chat and admin view, prompt cards from followed teams and picks, data notice on first use, unlimited access for the owner admin account.',
   'completed', 100, -570),
  ('PUNT AI release announcement',
   'After the owner has tested real answers: login pop-up, Newsroom Product development article with cover, and the release email (screenshot approval before sending).',
   'planned', 0, -569)
) as v(title, description, status, progress, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
