-- Keep history recovery off the hot five-minute results/settlement path.
-- Two-fixture batches now use targeted per-fixture queries; a 15-minute cadence avoids
-- overfilling the shared pg_net HTTP queue while the 21-item evidence backlog is worked down.

do $do$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'pfie-history-recovery'
  limit 1;

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'pfie-history-recovery',
    '*/15 * * * *',
    $$select public.invoke_cron('/api/cron/pfie-history-recovery', 90000)$$
  );
end
$do$;
