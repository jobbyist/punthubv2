-- Replace the fixed-hour counter with a strict rolling 60-minute quota.
-- A rolling window prevents boundary bursts (e.g. 90 calls at 10:59 and 90 at 11:00).
drop table if exists private.giphy_hourly_usage;

create table if not exists private.giphy_api_calls (
  id bigint generated always as identity primary key,
  called_at timestamptz not null default clock_timestamp()
);
create index if not exists giphy_api_calls_called_at_idx
  on private.giphy_api_calls (called_at);

revoke all on table private.giphy_api_calls from public, anon, authenticated;

create or replace function public.consume_giphy_hourly_quota()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_count integer;
  v_oldest timestamptz;
begin
  -- Serialize quota checks so concurrent serverless requests cannot overrun the cap.
  perform pg_catalog.pg_advisory_xact_lock(742001, 90);
  v_now := pg_catalog.clock_timestamp();

  delete from private.giphy_api_calls
  where called_at <= v_now - interval '1 hour';

  select count(*)::integer, min(called_at)
    into v_count, v_oldest
  from private.giphy_api_calls;

  if v_count >= 90 then
    return jsonb_build_object(
      'allowed', false,
      'limit', 90,
      'remaining', 0,
      'reset_at', v_oldest + interval '1 hour'
    );
  end if;

  insert into private.giphy_api_calls (called_at) values (v_now);

  return jsonb_build_object(
    'allowed', true,
    'limit', 90,
    'remaining', greatest(0, 89 - v_count),
    'reset_at', coalesce(v_oldest + interval '1 hour', v_now + interval '1 hour')
  );
end;
$$;

revoke all on function public.consume_giphy_hourly_quota() from public, anon, authenticated;
grant execute on function public.consume_giphy_hourly_quota() to service_role;
