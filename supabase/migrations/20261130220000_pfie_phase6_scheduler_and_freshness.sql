-- Phase 6: complete scheduler telemetry and reduce repeated season-refresh retries.
create or replace function public.admin_pfie_scheduler_status()
returns table (
  job_id bigint,
  job_name text,
  schedule text,
  active boolean,
  last_run_at timestamptz,
  last_status text
)
language sql
security definer
set search_path = pg_catalog, cron, public, pg_temp
as $$
  select
    j.jobid,
    j.jobname,
    j.schedule,
    j.active,
    d.start_time,
    d.status
  from cron.job j
  left join lateral (
    select r.start_time, r.status
    from cron.job_run_details r
    where r.jobid = j.jobid
    order by r.start_time desc
    limit 1
  ) d on true
  where j.jobname in (
    'sync-results',
    'settle',
    'sync-fixtures',
    'sync-season',
    'sync-archive',
    'sync-tables',
    'sync-tables-late',
    'sync-tables-evening',
    'sync-tables-evening-late',
    'settlement-results-watchdog'
  )
  order by j.jobname;
$$;

revoke all on function public.admin_pfie_scheduler_status() from public, anon, authenticated;
grant execute on function public.admin_pfie_scheduler_status() to service_role;

-- sync-season was making 12 scheduled passes/day across the same launch competitions.
-- Four passes with max=3 cover the ten-competition allowlist once/day while reducing
-- repeated failed extraction attempts and unnecessary provider consumption by ~67%.
select cron.alter_job(36, schedule => '0,10,20,30 4 * * *');

do $$
begin
  if not exists (
    select 1 from cron.job
    where jobid = 36 and jobname = 'sync-season'
      and schedule = '0,10,20,30 4 * * *' and active
  ) then
    raise exception 'pfie_sync_season_schedule_update_failed';
  end if;
end;
$$;
