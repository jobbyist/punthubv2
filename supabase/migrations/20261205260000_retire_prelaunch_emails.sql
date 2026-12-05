-- Pre-launch emails are retired (owner, 5 December 2026). Send history tables are kept.
-- The welcome email is paused here too, until its new wording is approved; anyone who joins meanwhile stays queued.
select cron.unschedule(jobname) from cron.job where jobname in (
  'founding-welcome', 'founding-campaign-pass', 'founding-claim', 'founding-checklist', 'founding-referral',
  'founding-survey', 'founding-countdown', 'founding-practice', 'founding-launch-day-email',
  'founding-launch-day-email-rest', 'launch-notify');

-- A slip analysis that cannot be charged is removed, so it does not count as an attempt.
create or replace function public.complete_slip_analysis(p_user uuid, p_id bigint, p_result jsonb)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plan text; v_price integer := 0; v_ref text := 'slip-analysis:' || p_id::text;
begin
  select plan into v_plan from public.slip_analyses where id = p_id and user_id = p_user and result is null;
  if v_plan is null then return -1; end if;
  if v_plan = 'payg' then
    perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
    select credits into v_price from public.credit_prices where feature = 'betslip_analysis' and active;
    if v_price is null or public.credit_balance(p_user) < v_price then
      delete from public.slip_analyses where id = p_id and user_id = p_user and result is null;
      return -1;
    end if;
    insert into public.credit_ledger (user_id, kind, credits, feature, ref_id, reason)
    values (p_user, 'spend', -v_price, 'betslip_analysis', v_ref, 'PUNT AI slip analysis');
  end if;
  update public.slip_analyses set result = p_result where id = p_id;
  return v_price;
end $$;
revoke all on function public.complete_slip_analysis(uuid, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.complete_slip_analysis(uuid, bigint, jsonb) to service_role;
