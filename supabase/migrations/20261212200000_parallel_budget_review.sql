-- Owner approved the 11 December Parallel budget review on 12 December 2026.
-- Monthly ceilings only; the shared hard stop (api_spend_period_limits) is unchanged until the owner confirms the exact allowance.
update public.api_budgets set monthly_usd = 60, updated_at = now() where family in ('parallel', 'parallel-aux');
update public.api_budgets set monthly_usd = 30, updated_at = now() where family = 'parallel-newsroom';
update public.api_budgets set monthly_usd = 20, updated_at = now() where family = 'parallel-synthetic';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Parallel budget split and late-result polling (12 Dec)',
  'Monthly ceilings set to core $60, aux $60, newsroom $30, synthetic $20. Priority result checks for fixtures more than four hours old now run every 15 minutes. Hard stop stays at $200 until the owner confirms the exact allowance.',
  'PFIE / PUNT AI', 'completed', 'high', 100, 946
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 946);

update public.platform_implementation_tasks set status = 'completed', progress = 100
where title = 'Parallel budget review to 31 March 2027';
