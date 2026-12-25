-- Terms: Messages, PuntPoints transfers, betting partners and smaller corrections (owner request, 26 Dec 2026).
-- Apply only when the pages go live: effective_at is the moment it runs.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-28-messages-and-points', now(), '/terms')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Legal pages: Messages, transfers, partners and storage',
       'Older gaps in Terms and Privacy choices (EN and AF): a Messages clause, PuntPoints transfer limits as set in Admin, betting partners with a foreign licence, the PUNT AI duel preview and the full browser storage list. Marked [attorney review].',
       'documentation', 'in_progress', 'medium', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Legal pages: Messages, transfers, partners and storage');
