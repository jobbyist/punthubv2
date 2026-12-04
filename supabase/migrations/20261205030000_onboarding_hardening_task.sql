-- Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Onboarding email hardening: batched and paged reads',
  'Follow-up to the review on PR #588: batched sign-up lookups, full restriction list, shared 30-day limit, service-only guard on the unfinished sign-up reminder.',
  'Email Marketing Automation', 'completed', 'high', 100, 944
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 944);
