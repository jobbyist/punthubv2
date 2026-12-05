-- The signed-in ambassador's own payout minimum (owner confirmed R250 default, 5 December 2026).
create or replace function public.my_ambassador_payout_minimum()
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select payout_threshold_zar from public.marketing_ambassadors
  where user_id = auth.uid() and status in ('invited','trial','active','completed')
$$;
revoke all on function public.my_ambassador_payout_minimum() from public, anon, authenticated;
grant execute on function public.my_ambassador_payout_minimum() to authenticated;
