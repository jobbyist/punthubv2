-- Only the server-side service role may consume the GIPHY upstream quota.
-- The public API route invokes this function with SUPABASE_SERVICE_ROLE_KEY.
revoke all on function public.consume_giphy_hourly_quota() from public, anon, authenticated;
grant execute on function public.consume_giphy_hourly_quota() to service_role;
