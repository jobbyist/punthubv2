-- Parallel monthly ceilings by measured use (owner approved 12 Dec 2026, 22:43 and 22:45 SAST; Job 2a).
-- The US$200 hard stop (api_spend_period_limits, 28 Nov 2026 to 31 Mar 2027) is unchanged.
-- Measured on 12 Dec 2026 (month to date): core (PFIE Search, Extract and Responses) US$53.49, aux US$0.39,
-- newsroom US$3.95, synthetic US$0.21. Core runs at about US$4-7 a day; the general core lane hit its
-- 60 - 10 = US$50 limit at 19:37 UTC on 12 Dec and was blocked until 1 January.
-- New monthly ceilings (sum US$200): core 150, aux 10, newsroom 12, synthetic 28 (room for synthetic activity).
update public.api_budgets set monthly_usd = 150, updated_at = now(),
  note = 'Core Parallel: all PFIE Search, Extract and Responses (fixtures, results, settlement, standings) plus team badges. US$150 monthly (owner, 12 Dec 2026); the general lane stops US$10 below so settlement keeps headroom. Hard stop US$200 cumulative to 31 Mar 2027.'
  where family = 'parallel';
update public.api_budgets set monthly_usd = 10, updated_at = now(),
  note = 'Aux Parallel: PUNT AI live-web, slip analysis, Monitor lite and Task lite (PFIE Responses Low counts to core). US$10 monthly (owner, 12 Dec 2026).'
  where family = 'parallel-aux';
update public.api_budgets set monthly_usd = 12, updated_at = now(),
  note = 'Newsroom Parallel Responses Medium. US$12 monthly (owner, 12 Dec 2026); measured about US$0.30 a day.'
  where family = 'parallel-newsroom';
update public.api_budgets set monthly_usd = 28, updated_at = now(),
  note = 'Synthetic QA and AI community activity. US$28 monthly (owner, 12 Dec 2026), with room for the synthetic activity planned next; also capped by the experiment ledger.'
  where family = 'parallel-synthetic';

-- Lift monthly-budget blocks that the new ceilings no longer justify. The guard sets these until the month
-- resets and checks them before the budget, so without this the general core lane would stay blocked to 1 January.
-- Archived first, so the lift is auditable and reversible.
create table if not exists public.api_provider_backoff_archive (
  like public.api_provider_backoff,
  archived_at timestamptz not null default now(),
  archive_reason text not null
);
alter table public.api_provider_backoff_archive enable row level security;
revoke all on public.api_provider_backoff_archive from anon, authenticated;
grant select, insert on public.api_provider_backoff_archive to service_role;
drop policy if exists api_provider_backoff_archive_admin_read on public.api_provider_backoff_archive;
create policy api_provider_backoff_archive_admin_read
  on public.api_provider_backoff_archive for select to authenticated using (public.is_admin());
grant select on public.api_provider_backoff_archive to authenticated;

with lifted as (
  delete from public.api_provider_backoff b
   where b.scope = 'family'
     and b.reason_code = 'family_monthly_usd_budget_exhausted'
     and exists (
       select 1 from public.api_budgets a
        where a.family = split_part(b.scope_key, ':', 1)
          and public.api_family_spend_usd(a.family)
              < case when b.scope_key like '%:general' and a.family = 'parallel' then a.monthly_usd - 10 else a.monthly_usd end
     )
  returning b.*
)
insert into public.api_provider_backoff_archive
  (scope, scope_key, blocked_until, reason_code, feature, competition, job_run_id, metadata, created_at, updated_at, archive_reason)
select scope, scope_key, blocked_until, reason_code, feature, competition, job_run_id, metadata, created_at, updated_at,
       'lifted: monthly ceiling raised (owner, 12 Dec 2026)'
  from lifted;

update public.platform_implementation_tasks
   set status = 'completed', progress = 100, completed_at = now(), updated_at = now(),
       description = 'Monthly ceilings core 150, aux 10, newsroom 12, synthetic 28 (sum US$200); the US$200 hard stop is unchanged. The month-long block on the general core lane (hit 12 Dec 19:37 UTC) was lifted and archived.'
 where sort_order = 1107;
