-- Wider PFIE coverage (owner, 5 December 2026). US dollar ceilings are not changed here.
-- Ten overnight slots (was eight) so all 22 competitions fit one night.
select cron.schedule(
  'sync-fixtures',
  '0,6,12,18,24,30,36,42,48,54 1 * * *',
  $$select public.invoke_cron('/api/cron/sync-fixtures', 200000)$$
);

update public.api_quota_limits
set daily_cap = 1000, monthly_cap = 15000, updated_at = now(),
    note = 'General-purpose pool raised for wider fixture coverage (owner, 5 Dec 2026). US dollar ceilings still apply.'
where provider = 'parallel-chat:low';

-- Platform Updates
update public.platform_implementation_tasks
set description = 'Merged in PR #637 and deployed. Production verification of settlement times and tables in progress.', progress = 85
where sort_order = 990;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: wider fixture coverage and vetted results publishers',
  'Fixtures and results for 12 competitions beyond the main ten, including Europa League, FA Cup and Carling Knockout. More vetted publishers; two must still agree. Owner action: raise the Parallel US dollar ceiling before it is reached.',
  'PFIE / PUNT AI', 'in_progress', 'high', 80, 995
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 995);
