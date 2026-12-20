-- Prune pg_cron run history in small, paced batches (oldest first, by primary key) instead of one
-- large DELETE, so the one-off backlog and the nightly run stay well below the Nano disk IO baseline.
-- Retention stays at 7 days; application, PFIE, settlement and user records are untouched.
CREATE OR REPLACE FUNCTION public.prune_cron_job_run_details()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'cron', 'pg_temp'
AS $function$
declare
  v_batch constant integer := 2000;
  v_max_batches constant integer := 60;
  v_deleted integer := 0;
  v_n integer;
  i integer;
begin
  for i in 1..v_max_batches loop
    delete from cron.job_run_details
    where runid in (
      select runid from cron.job_run_details
      where start_time < now() - interval '7 days'
      order by runid
      limit v_batch
    );
    get diagnostics v_n = row_count;
    v_deleted := v_deleted + v_n;
    exit when v_n < v_batch;
    perform pg_sleep(0.5);
  end loop;
  return v_deleted;
end;
$function$;

revoke all on function public.prune_cron_job_run_details() from public, anon, authenticated;
