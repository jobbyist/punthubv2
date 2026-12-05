-- Platform Updates: NO PUNT INTENDED teaser and landing page on 6 December; wave 1 started (owner, 5 December 2026).
update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now()
where title = 'B3 NO PUNT INTENDED: brand system, rollout and 2027 calendar (PDF)';

update public.platform_implementation_tasks set due_date = date '2026-12-06', priority = 'high', updated_at = now(),
  description = 'Brought forward by the owner on 5 December: create on the morning of Sunday 6 December 2026, with the landing page.'
where title = 'B4 NO PUNT INTENDED teaser video for socials';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order)
select 'B5 NO PUNT INTENDED dedicated landing page', 'Dedicated publication page with the approved identity, Vol. 1 date (18 December), pillars and sign-up/reminder call to action; link from /tools and roadmap. Build on the morning of 6 December 2026.',
  'Task B: 14 December release', 'planned', 'high', 0, date '2026-12-06', -696
where not exists (select 1 from public.platform_implementation_tasks where title = 'B5 NO PUNT INTENDED dedicated landing page');

update public.platform_implementation_tasks set status = 'in_progress', progress = 10, updated_at = now()
where title in ('A1 /tools refresh + Tools in the Discover dock menu', 'A7 Purchase notifications, PDF receipts, billing history',
  'A8 Wallet pack names and non-refundable notice', 'A12 Preferred bookmaker in Account and directory') and status <> 'completed';
