-- A Polymarket reading that repeats the last one no longer takes a new row.
--
-- Before: every 15 minutes each outcome got a new row, though about 88 in 100 readings had the same prices as the one before.
-- After: when nothing about the price changed, the outcome's newest row is brought up to date instead (times, book sizes,
-- volume and liquidity), so freshness checks still see a current reading. Any change to the bid, ask, last trade or
-- eligibility is a new row, as before. A reading older than the newest row is also stored as before.
-- Starts on 30 December 2026: the market features (Tuesday 29 December) first build their history from hourly rows.

create or replace function private.market_observation_repeat()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_last public.pfie_market_observations;
begin
  select o.* into v_last from public.pfie_market_observations o
  where o.market_outcome_id = new.market_outcome_id
  order by o.source_timestamp desc, o.observed_at desc, o.id desc limit 1;
  if not found or new.source_timestamp < v_last.source_timestamp or new.observed_at < v_last.observed_at
    or (new.best_bid_price, new.best_ask_price, new.midpoint_price, new.spread, new.last_trade_price, new.selected_price,
        new.is_eligible, new.ineligible_reason)
      is distinct from
       (v_last.best_bid_price, v_last.best_ask_price, v_last.midpoint_price, v_last.spread, v_last.last_trade_price,
        v_last.selected_price, v_last.is_eligible, v_last.ineligible_reason)
  then
    return new;
  end if;
  update public.pfie_market_observations o
  set source_timestamp = new.source_timestamp, observed_at = new.observed_at, book_hash = new.book_hash,
      best_bid_size = new.best_bid_size, best_ask_size = new.best_ask_size,
      volume_24h = new.volume_24h, liquidity = new.liquidity
  where o.id = v_last.id;
  return null;
end $$;
revoke all on function private.market_observation_repeat() from public, anon, authenticated;

drop trigger if exists market_observation_repeat on public.pfie_market_observations;
create trigger market_observation_repeat before insert on public.pfie_market_observations
  for each row when (now() >= timestamptz '2026-12-30 00:00+02')
  execute function private.market_observation_repeat();
