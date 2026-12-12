-- Settlement time tracking (owner target: picks graded within 30 minutes of full time).
-- 1. settlement_sla(days): every fixture with picks that kicked off in the window, with when its picks were graded.
--    Service role only; the admin server function checks is_admin() first. Returns no member data.
create or replace function public.settlement_sla(p_days integer default 7)
returns table (
  fixture_id uuid,
  competition text,
  home text,
  away text,
  kickoff_at timestamptz,
  status text,
  home_score integer,
  away_score integer,
  picks integer,
  settled integer,
  first_settled_at timestamptz,
  last_settled_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select f.id, f.competition, f.home, f.away, f.kickoff_at, f.status, f.home_score, f.away_score,
         count(p.id)::integer, count(pr.prediction_id)::integer, min(pr.settled_at), max(pr.settled_at)
  from public.fixtures f
  join public.predictions p on p.fixture_id = f.id
  left join public.prediction_results pr on pr.prediction_id = p.id
  where f.kickoff_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30))
    and f.kickoff_at < now()
  group by f.id
  order by f.kickoff_at desc
  limit 500;
$$;

revoke all on function public.settlement_sla(integer) from public, anon, authenticated;
grant execute on function public.settlement_sla(integer) to service_role;

-- 2. Operations switches (admin only). The overdue-settlement email to the support inbox starts off and is
--    switched on in Admin > PFIE once the owner has approved the email.
create table if not exists public.ops_settings (
  key text primary key check (key in ('settlement_overdue_alerts')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.ops_settings enable row level security;
drop policy if exists ops_settings_admin_all on public.ops_settings;
create policy ops_settings_admin_all on public.ops_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.ops_settings (key) values ('settlement_overdue_alerts') on conflict (key) do nothing;

-- 3. Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: settlement time tracking and overdue alert',
  'Admin > PFIE shows minutes from full time to grading per match (7 days: share within 30 minutes, median, slowest) and matches with picks still open 30 minutes after full time. An alert to the support inbox per overdue match is built and switched off until the owner approves it.',
  'PFIE / PUNT AI', 'in_progress', 'high', 80, 1050
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1050);

-- ---------------------------------------------------------------------------
-- In-admin alerts. admin_notifications (Realtime, admin-only RLS) already powers the banner at the top of /admin;
-- it now also carries operational alerts. Severity and the admin tab to open are optional.
-- ---------------------------------------------------------------------------
alter table public.admin_notifications
  add column if not exists severity text not null default 'info'
    check (severity in ('info', 'warning', 'critical')),
  add column if not exists target_tab text;
