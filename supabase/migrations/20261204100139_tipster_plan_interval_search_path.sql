-- Security hardening: pin tipster_plan_interval to an empty search_path.
-- 20261129000000_critical_supabase_security_hardening already set it to
-- `public, pg_temp`; the body uses only built-ins, so '' is the tightest
-- setting and removes any reliance on objects in public. Body unchanged.
create or replace function public.tipster_plan_interval(p_plan text)
returns interval
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'week' then interval '7 days' when 'month' then interval '30 days' end;
$$;
