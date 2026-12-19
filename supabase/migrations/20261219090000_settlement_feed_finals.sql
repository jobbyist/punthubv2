-- Fast settlement from the free ESPN scoreboard (owner rule, 12 Dec 2026: a structured feed final verifies on its own
-- when no official or trusted source states a different score). Every two minutes, matches with open picks that ESPN
-- shows at full time are verified in code (no Parallel search, extract or model) and their picks settled. The
-- existing five-minute watchdog still reads the official and trusted sites for everything else.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'settlement-feed-finals') then
    perform cron.unschedule('settlement-feed-finals');
  end if;
end;
$$;

select cron.schedule(
  'settlement-feed-finals',
  '1-59/2 * * * *',
  $$select public.invoke_cron('/api/cron/sync-results?feed=1', 60000)$$
);
