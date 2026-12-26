-- Raw Polymarket readings are kept for seven days.
--
-- Before: every reading (about 25,000 rows a day) was kept for good, which is most of the database's growth.
-- After: each night the readings older than seven days go. The newest reading of every outcome always stays, so the
-- latest price of a market never disappears. Prices shown on match cards (fixture_odds) are kept elsewhere and don't change.
-- The first clear-out is 30 December 2026, after the market features have built their history from these readings.

create or replace function private.prune_market_observations(p_keep interval default interval '7 days', p_limit integer default 60000)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer;
begin
  if p_keep < interval '7 days' then raise exception 'keep_at_least_seven_days'; end if;
  delete from public.pfie_market_observations d
  where d.id in (
    select o.id from public.pfie_market_observations o
    where o.observed_at < now() - p_keep
      and exists (
        select 1 from public.pfie_market_observations n
        where n.market_outcome_id = o.market_outcome_id
          and (n.source_timestamp, n.observed_at, n.id) > (o.source_timestamp, o.observed_at, o.id))
    order by o.id
    limit p_limit);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function private.prune_market_observations(interval, integer) from public, anon, authenticated;

-- 03:50 in South Africa, away from the other nightly jobs.
select cron.unschedule(jobid) from cron.job where jobname = 'market-observations-retention';
select cron.schedule('market-observations-retention', '50 1 * * *',
  $$select private.prune_market_observations() where now() >= timestamptz '2026-12-30 00:00+02'$$);

-- The same columns lead pfie_market_observations_latest_tiebreak_idx, so this one only took up space.
drop index if exists public.pfie_market_observations_latest_idx;
