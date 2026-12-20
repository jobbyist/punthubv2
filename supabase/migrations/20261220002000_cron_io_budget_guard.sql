-- Keep the high-frequency live-score and settlement cadence intact while reducing
-- avoidable backstop polling and bounding pg_cron execution-history growth.
--
-- PuntPicks is also nudged directly when work is queued, so the cron job is a
-- recovery backstop. Logs show the existing backstop is already running about every two minutes. Personalised push deliveries are queued and tolerate a
-- three-minute drain interval during database recovery.

do $$
declare
  v_push_ids bigint[];
  v_puntpicks_ids bigint[];
begin
  select array_agg(jobid order by jobid) into v_push_ids
  from cron.job
  where active and command like '%/api/cron/personalized-push%';

  if coalesce(cardinality(v_push_ids), 0) <> 1 then
    raise exception 'Expected exactly one active personalized-push job; found %',
      coalesce(cardinality(v_push_ids), 0);
  end if;

  select array_agg(jobid order by jobid) into v_puntpicks_ids
  from cron.job
  where active and command like '%/api/cron/puntpicks-worker%';

  if coalesce(cardinality(v_puntpicks_ids), 0) <> 1 then
    raise exception 'Expected exactly one active puntpicks-worker job; found %',
      coalesce(cardinality(v_puntpicks_ids), 0);
  end if;

  -- Reduce 1,440 daily invocations to 480.
  perform cron.alter_job(v_push_ids[1], schedule := '*/3 * * * *');

  -- Reduce the backstop to 480 daily invocations. Immediate app nudges remain active.
  perform cron.alter_job(v_puntpicks_ids[1], schedule := '*/3 * * * *');
end
$$;

-- pg_cron execution details reached 32 MB. Keep seven days of operational
-- history; this does not touch application, PFIE, settlement or user records.
do $$
begin
  if exists (
    select 1 from cron.job where jobname = 'puntr-cron-history-retention'
  ) then
    perform cron.alter_job(
      (select jobid from cron.job where jobname = 'puntr-cron-history-retention' limit 1),
      schedule := '47 3 * * *'
    );
  else
    perform cron.schedule(
      'puntr-cron-history-retention',
      '47 3 * * *',
      $job$delete from cron.job_run_details
            where start_time < now() - interval '7 days'$job$
    );
  end if;
end
$$;
