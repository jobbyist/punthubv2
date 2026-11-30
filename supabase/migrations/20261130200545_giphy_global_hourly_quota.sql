-- Enforce a shared, atomic GIPHY upstream request budget across all Vercel instances.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.giphy_hourly_usage (
  hour_start timestamptz primary key,
  call_count integer not null default 0 check (call_count between 0 and 90),
  updated_at timestamptz not null default now()
);

revoke all on table private.giphy_hourly_usage from public, anon, authenticated;

create or replace function public.consume_giphy_hourly_quota()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour timestamptz := date_trunc('hour', now() at time zone 'UTC') at time zone 'UTC';
  v_count integer;
begin
  insert into private.giphy_hourly_usage (hour_start, call_count, updated_at)
  values (v_hour, 1, now())
  on conflict (hour_start) do update
    set call_count = private.giphy_hourly_usage.call_count + 1,
        updated_at = now()
    where private.giphy_hourly_usage.call_count < 90
  returning call_count into v_count;

  if v_count is null then
    return jsonb_build_object(
      'allowed', false,
      'limit', 90,
      'remaining', 0,
      'reset_at', v_hour + interval '1 hour'
    );
  end if;

  delete from private.giphy_hourly_usage
  where hour_start < v_hour - interval '48 hours';

  return jsonb_build_object(
    'allowed', true,
    'limit', 90,
    'remaining', greatest(0, 90 - v_count),
    'reset_at', v_hour + interval '1 hour'
  );
end;
$$;

revoke all on function public.consume_giphy_hourly_quota() from public;
grant execute on function public.consume_giphy_hourly_quota() to anon, authenticated;
