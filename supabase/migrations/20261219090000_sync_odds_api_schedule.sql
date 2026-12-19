-- The Odds API reference-odds job (src/routes/api.cron.sync-odds-api.ts): once a day at 07:15 SAST.
-- The route itself does nothing unless ODDS_AUTOMATION_ENABLED=true, ODDS_API_KEY is set and the bookmaker is
-- approved in bookmaker_odds_permissions, so scheduling it spends no credits until those are in place.
select cron.unschedule('sync-odds-api') where exists (select 1 from cron.job where jobname = 'sync-odds-api');
select cron.schedule('sync-odds-api', '15 5 * * *',
  $$select public.invoke_cron('/api/cron/sync-odds-api')$$);
