-- Read-only PFIE scheduler telemetry for the verified admin operations console.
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
  where j.command ilike '%sync-tables%'
     or j.command ilike '%sync-fixtures%'
     or j.command ilike '%sync-results%'
  order by j.jobname;
$$;

revoke all on function public.admin_pfie_scheduler_status() from public, anon, authenticated;
grant execute on function public.admin_pfie_scheduler_status() to service_role;
