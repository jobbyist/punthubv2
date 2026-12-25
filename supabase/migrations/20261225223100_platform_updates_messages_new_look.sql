-- Platform Updates: Messages in the new look and Admin > Messages (25 Dec 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Messages: new look and admin screen',
       'Messages pages redesigned in the new look, with entry points in the menu and account, and Admin > Messages for reports, pauses and the platform switch. Built on feat/direct-messages; waits for the owner to approve the screens before it is merged and the admin migration is applied.',
       'feature', 'in_progress', 'high', 80, 1469
 where not exists (select 1 from public.platform_implementation_tasks where title = 'Messages: new look and admin screen');
