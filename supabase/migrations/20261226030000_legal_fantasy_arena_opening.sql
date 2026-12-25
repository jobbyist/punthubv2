-- Terms, Privacy and Refunds for the day Fantasy Arena opens to every member (owner request, 26 Dec 2026).
-- Records the new notice versions. Apply only when the pages go live: effective_at is the moment it runs.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-28-fantasy-arena-credits', now(), '/terms'),
  ('privacy', '2026-12-28-fantasy-arena-credits', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Legal pages: Fantasy Arena opening day',
       'Terms, Privacy and Refunds (EN and AF) for the day the Arena opens to every member: what Arena Points can be used for, Story Mode and Face-Off credits and when they come back, monthly Pro credits paying for both, and trading cards once they open. Marked [attorney review].',
       'documentation', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Legal pages: Fantasy Arena opening day');
