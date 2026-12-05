-- Tables follow results (owner, 5 December 2026): the 12-hourly windows stay, and a check every 20 minutes picks up
-- any league whose result was confirmed since its last refresh. The job only works when a league is due.
select cron.schedule(
  'sync-tables-after-results',
  '7,27,47 * * * *',
  $$select public.invoke_cron('/api/cron/sync-tables?job=standings&max=1')$$
);
