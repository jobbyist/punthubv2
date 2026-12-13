-- PuntPicks switched on (owner, 13 Dec 2026). Two live Deep runs delivered end to end after the background fix.
insert into public.app_settings (key, value) values ('puntpicks_enabled', 'true')
on conflict (key) do update set value = 'true';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PuntPicks launch: nav tags, pricing entry and feature banner',
       'PuntPicks switched on. "New" tag in the desktop menu, mobile menu and side navigation; PuntPicks row in the Pay-As-You-Go and Pro plan lists on /pricing (from plan-catalog); PuntPicks wordmark and feature banner on the homepage, /pricing and /tools; branded member prompts.',
       'feature', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) + 10 from public.platform_implementation_tasks)
where not exists (select 1 from public.platform_implementation_tasks where title = 'PuntPicks launch: nav tags, pricing entry and feature banner');
