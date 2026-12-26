-- Deleted rows leave space that only their own table can reuse. By 6 January the nightly clear-out has removed the old
-- repeat readings, so one compacting then hands that space back to the database. It takes a few seconds at 04:22 in South
-- Africa, between two price readings. The table is small by then, so the yearly repeat of this date does no harm.
select cron.unschedule(jobid) from cron.job where jobname = 'market-observations-compact';
select cron.schedule('market-observations-compact', '22 2 6 1 *', 'vacuum (full, analyze) public.pfie_market_observations');
