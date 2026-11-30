-- Read-only GIPHY quota telemetry for the server-side admin usage dashboard.
-- The application server performs the member/admin authorization check before calling this
-- service-role-only function. No browser role can inspect the private request ledger.
create or replace function public.admin_giphy_quota_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_used integer;
  v_oldest timestamptz;
begin
  select count(*)::integer, min(called_at)
    into v_used, v_oldest
  from private.giphy_api_calls
  where called_at > v_now - interval '1 hour';

  return pg_catalog.jsonb_build_object(
    'limit', 90,
    'used', v_used,
    'remaining', greatest(0, 90 - v_used),
    'oldest_call_at', v_oldest,
    'reset_at', case
      when v_oldest is null then null
      else v_oldest + interval '1 hour'
    end
  );
end;
$$;

revoke all on function public.admin_giphy_quota_status() from public, anon, authenticated;
grant execute on function public.admin_giphy_quota_status() to service_role;
