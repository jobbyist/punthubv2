-- The first six-fixture history recovery batch exceeded the 90-second cron request budget.
-- Two fixtures per five-minute run keeps each invocation bounded while preserving steady backlog progress.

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
    '*/5 * * * *',
    $$select public.invoke_cron('/api/cron/pfie-history-recovery', 90000)$$
  );
end
$do$;
