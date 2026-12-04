-- From 14 Dec 2026 (enforced by the app's paid-features date) the AI betslip converter needs Puntr Pro
-- (10 AI reads a day included) or Pay-As-You-Go credits (3 per successful AI read).
update public.credit_prices set title = 'AI betslip read', credits = 3, active = true where feature = 'slip_analysis';

create or replace function public.slip_access(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = p_user;
  return jsonb_build_object(
    'pro', public.has_entitlement(p_user, 'pro') or coalesce(v_profile.account_type = 'pro', false),
    'balance', public.credit_balance(p_user),
    'price', coalesce((select credits from public.credit_prices where feature = 'slip_analysis' and active), 3),
    'problem', public.member_can_transact(v_profile),
    'ai_used', (select count(*) from public.slip_parses
                 where user_id = p_user and used_ai and created_at > now() - interval '24 hours'));
end $$;

create or replace function public.charge_slip_ai_read(p_user uuid, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_price integer; v_ref text := 'slip:' || p_id::text; v_profile public.profiles;
begin
  if not exists (select 1 from public.slip_parses where id = p_id and user_id = p_user and used_ai) then
    return false;
  end if;
  select * into v_profile from public.profiles where id = p_user;
  if public.member_can_transact(v_profile) is not null then return false; end if;
  select credits into v_price from public.credit_prices where feature = 'slip_analysis' and active;
  if v_price is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
  if exists (select 1 from public.credit_ledger where user_id = p_user and kind = 'spend' and ref_id = v_ref) then
    return true;
  end if;
  if public.credit_balance(p_user) < v_price then return false; end if;
  insert into public.credit_ledger (user_id, kind, credits, feature, ref_id, reason)
  values (p_user, 'spend', -v_price, 'slip_analysis', v_ref, 'AI betslip read');
  return true;
end $$;

revoke all on function public.slip_access(uuid) from public, anon, authenticated;
revoke all on function public.charge_slip_ai_read(uuid, bigint) from public, anon, authenticated;
grant execute on function public.slip_access(uuid) to service_role;
grant execute on function public.charge_slip_ai_read(uuid, bigint) to service_role;
