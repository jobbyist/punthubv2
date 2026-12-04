-- PUNT AI costs more when it is paid from free Founding Member monthly credits (owner, 5 December 2026).
-- Free credits are used first. Bought and admin-granted credits keep the standard price.
alter table public.credit_prices add column if not exists founding_credits integer check (founding_credits > 0);
update public.credit_prices set founding_credits = 3 where feature in ('punt_ai_live', 'punt_ai_writeup');

-- How much of a spend came out of free Founding credits.
alter table public.credit_ledger add column if not exists free_credits integer check (free_credits >= 0);

create or replace function public.founding_free_balance(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0, least(
    coalesce(sum(credits) filter (where kind = 'grant' and ref_id like 'founding_monthly:%'), 0)
      - coalesce(sum(free_credits) filter (where kind = 'spend'), 0),
    coalesce(sum(credits), 0)))::integer
  from public.credit_ledger where user_id = p_user;
$$;

create or replace function public.credit_quote(p_user uuid, p_feature text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_price public.credit_prices;
  v_free integer := public.founding_free_balance(p_user);
  v_balance integer := public.credit_balance(p_user);
begin
  select * into v_price from public.credit_prices where feature = p_feature and active;
  if not found then return null; end if;
  if v_price.founding_credits is null or v_free = 0 then
    return jsonb_build_object('credits', v_price.credits, 'free', least(v_free, v_price.credits));
  end if;
  if v_free >= v_price.founding_credits then
    return jsonb_build_object('credits', v_price.founding_credits, 'free', v_price.founding_credits);
  end if;
  -- Too few free credits left for a whole use: bought credits pay at the standard price if they can.
  if v_balance - v_free >= v_price.credits then
    return jsonb_build_object('credits', v_price.credits, 'free', 0);
  end if;
  return jsonb_build_object('credits', v_price.founding_credits, 'free', v_free);
end;
$$;

-- Spends written by other functions draw on free credits first too.
create or replace function public.credit_ledger_mark_free()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind = 'spend' and new.free_credits is null then
    new.free_credits := least(public.founding_free_balance(new.user_id), -new.credits);
  end if;
  return new;
end;
$$;
drop trigger if exists credit_ledger_mark_free on public.credit_ledger;
create trigger credit_ledger_mark_free before insert on public.credit_ledger
  for each row execute function public.credit_ledger_mark_free();

revoke all on function public.founding_free_balance(uuid), public.credit_quote(uuid, text),
  public.credit_ledger_mark_free() from public, anon, authenticated;
grant execute on function public.founding_free_balance(uuid), public.credit_quote(uuid, text) to service_role;

create or replace function public.spend_credits(p_feature text, p_ref text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_price public.credit_prices;
  v_problem text;
  v_month integer;
  v_day integer;
  v_capped boolean := false;
  v_quote jsonb;
  v_cost integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.mvp_open() then raise exception 'not_launched' using errcode = 'P0001'; end if;
  if p_ref is null or char_length(p_ref) not between 3 and 120 then raise exception 'bad_ref' using errcode = 'P0001'; end if;
  select * into v_price from public.credit_prices where feature = p_feature and active;
  if not found then raise exception 'unknown_feature' using errcode = 'P0001'; end if;
  select * into v_profile from public.profiles where id = v_uid;
  v_problem := public.member_can_transact(v_profile);
  if v_problem is not null then raise exception '%', v_problem using errcode = 'P0001'; end if;

  if public.is_admin() then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid), 'reason', 'included');
  end if;

  perform pg_advisory_xact_lock(hashtext('credits:' || v_uid::text));

  if public.has_entitlement(v_uid, 'pro') or v_profile.account_type = 'pro' then
    if exists (select 1 from public.pro_usage where user_id = v_uid and ref_id = p_ref) then
      return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid), 'reason', 'included');
    end if;
    select count(*) filter (where used_at > now() - interval '30 days'),
           count(*) filter (where used_at >= date_trunc('day', now() at time zone 'Africa/Johannesburg')
                                              at time zone 'Africa/Johannesburg')
      into v_month, v_day
      from public.pro_usage where user_id = v_uid and used_at > now() - interval '30 days';
    if v_month < public.pro_cap(v_uid)
       and v_day < coalesce((select value::integer from public.app_settings where key = 'pro_cap_daily'), 15) then
      insert into public.pro_usage (user_id, ref_id, feature) values (v_uid, p_ref, p_feature);
      return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid), 'reason', 'included');
    end if;
    v_capped := true; -- past the fair-use cap: the action costs credits like Pay-As-You-Go
  end if;

  if exists (select 1 from public.credit_ledger where user_id = v_uid and kind = 'spend' and ref_id = p_ref) then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid), 'reason', 'already_paid');
  end if;
  v_quote := public.credit_quote(v_uid, p_feature);
  v_cost := (v_quote ->> 'credits')::integer;
  if public.credit_balance(v_uid) < v_cost then
    raise exception '%', case when v_capped then 'fair_use_reached' else 'insufficient_credits' end using errcode = 'P0001';
  end if;
  insert into public.credit_ledger (user_id, kind, credits, free_credits, feature, ref_id, reason)
  values (v_uid, 'spend', -v_cost, (v_quote ->> 'free')::integer, p_feature, p_ref, v_price.title);
  return jsonb_build_object('charged', v_cost, 'balance', public.credit_balance(v_uid),
                            'reason', case when v_capped then 'fair_use_charged' else 'charged' end);
end;
$$;

insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-05-founding-credit-rate', now(), '/terms')
on conflict (kind, version) do nothing;
