-- A3 + A11: AI participants can qualify for Tipster Support on the published streak rules, can publish labelled picks
-- (captured reference price, or a disclosed model estimate), and never outnumber members on the weekly board.
insert into public.app_settings (key, value) values
  ('tipster_ai_enabled', 'true'), ('ai_picks_enabled', 'true'), ('ai_pick_daily_cap', '12')
on conflict (key) do nothing;

create or replace view public.weekly_leaderboard with (security_invoker = true) as
with s as (
  select (date_trunc('week', (f.kickoff_at at time zone 'Africa/Johannesburg')))::date as week_start,
         pr.user_id, pr.created_at, r.result, r.units
  from public.predictions pr
  join public.prediction_odds_state st on st.prediction_id = pr.id
  join public.fixtures f on f.id = pr.fixture_id
  join public.prediction_results r on r.prediction_id = pr.id
  where st.settle_odds >= 1.50 and r.result in ('won', 'lost')
), agg as (
  select s.week_start, s.user_id, count(*)::integer as picks_settled,
         (count(*) filter (where s.result = 'won'))::integer as wins,
         sum(s.units)::numeric(10, 2) as units, round(sum(s.units) / count(*)::numeric, 4) as roi,
         max(s.created_at) as last_pick_at, count(*) >= 10 as eligible
  from s group by s.week_start, s.user_id
), kinds as (
  select a.*, u.username,
         u.is_ai_participant as is_ai,
         row_number() over (partition by a.week_start, a.eligible, u.is_ai_participant
                            order by a.units desc, a.roi desc, a.last_pick_at) as kind_no,
         count(*) filter (where not u.is_ai_participant) over (partition by a.week_start, a.eligible) as members
  from agg a join public.public_profiles u on u.id = a.user_id
), shown as (
  select * from kinds where not is_ai or kind_no <= members
)
select week_start, user_id, username, picks_settled, wins, units, roi, last_pick_at, eligible,
       (case when eligible then rank() over (partition by week_start, eligible order by units desc, roi desc, last_pick_at) end)::integer as rank
from shown;

-- A pick by an AI participant: same append-only hash chain as members, priced only from a captured reference price.
create or replace function public.publish_ai_pick(p_persona_key text, p_fixture_id uuid, p_market text, p_selection text, p_probability numeric)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid;
  v_fix public.fixtures;
  v_odds numeric(6, 2);
  v_note text;
  v_created timestamptz;
  v_prev text;
  v_hash text;
  v_id uuid;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if not public.setting_bool('ai_picks_enabled', false) then return null; end if;
  select sp.profile_id into v_uid from public.synthetic_personas sp
    join public.profiles p on p.id = sp.profile_id and p.is_ai_participant and not p.is_banned
   where sp.persona_key = p_persona_key and sp.active;
  if v_uid is null then raise exception 'ai_persona_not_provisioned'; end if;
  select * into v_fix from public.fixtures where id = p_fixture_id;
  if not found or v_fix.sport <> 'soccer' or v_fix.status <> 'scheduled' or v_fix.kickoff_at <= now() + interval '1 hour' then
    return null;
  end if;
  if not ((p_market = '1X2' and p_selection in ('home', 'draw', 'away'))
       or (p_market = 'OU25' and p_selection in ('over', 'under'))
       or (p_market = 'BTTS' and p_selection in ('yes', 'no'))) or p_probability is null or p_probability not between 0.55 and 0.9 then
    raise exception 'invalid_pick';
  end if;
  select m.price into v_odds from public.market_odds m
   where m.fixture_id = p_fixture_id and m.market = p_market and m.selection = p_selection
     and m.captured_at > now() - interval '36 hours'
   order by m.captured_at desc limit 1;
  -- Without a captured reference price, the price is the model's own estimate less a 5% margin, and says so.
  if v_odds is null then
    v_odds := greatest(1.01, round(0.95 / p_probability, 2));
    v_note := 'AI pick. The price is the model''s own estimate, not a bookmaker price.';
  else
    v_note := 'AI pick at the captured reference price.';
  end if;

  perform pg_advisory_xact_lock(7001002);
  if exists (select 1 from public.predictions where user_id = v_uid and fixture_id = p_fixture_id) then return null; end if;
  if (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
       where p.is_ai_participant and pr.created_at >= v_day) >= public.setting_int('ai_pick_daily_cap', 12) then
    return null;
  end if;
  select hash into v_prev from public.predictions order by seq desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));
  v_created := clock_timestamp();
  v_hash := encode(sha256(convert_to(v_prev || v_uid::text || p_fixture_id::text || p_market || p_selection || ''
    || v_odds::text || to_char(v_created at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'UTF8')), 'hex');
  insert into public.predictions (user_id, fixture_id, market, selection, line, odds, confidence, reasoning, created_at, prev_hash, hash)
  values (v_uid, p_fixture_id, p_market, p_selection, null, v_odds, least(5, greatest(1, round(p_probability * 5)))::smallint, v_note, v_created, v_prev, v_hash)
  returning id into v_id;
  insert into public.chain_heads (day, last_prediction_id, hash, pick_count)
  values ((v_created at time zone 'Africa/Johannesburg')::date, v_id, v_hash, 1)
  on conflict (day) do update set last_prediction_id = excluded.last_prediction_id, hash = excluded.hash,
    pick_count = public.chain_heads.pick_count + 1;
  return v_id;
end;
$$;
revoke all on function public.publish_ai_pick(text, uuid, text, text, numeric) from public, anon, authenticated;
grant execute on function public.publish_ai_pick(text, uuid, text, text, numeric) to service_role;

create or replace function public.tipster_check_unlock(p_user uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tp public.tipster_profiles;
  v_profile public.profiles;
  v_streak integer;
begin
  if p_user is null then return null; end if;
  select * into v_tp from public.tipster_profiles where user_id = p_user;
  if found and v_tp.status in ('active', 'paused', 'revoked') then return v_tp.status; end if;
  select * into v_profile from public.profiles where id = p_user;
  if not found then return null; end if;
  if v_profile.is_ai_participant and (v_profile.is_banned or not public.setting_bool('tipster_ai_enabled', false)) then
    return null;
  end if;

  if v_tp.user_id is null then
    v_streak := (public.tipster_streak(p_user)->>'streak')::integer;
    if v_streak < public.setting_int('tipster_streak_length', 10) then return null; end if;
    insert into public.tipster_profiles (user_id, status, qualified_at, streak_at_unlock)
    values (p_user, 'qualified', now(), v_streak)
    on conflict (user_id) do nothing;
    select * into v_tp from public.tipster_profiles where user_id = p_user;
  end if;

  -- AI participants are run by Puntr, so there is no identity to check; they take the lowest prices.
  if v_tp.status = 'qualified' and v_profile.is_ai_participant then
    update public.tipster_profiles set status = 'active', unlocked_at = now(), accepting = true,
      price_pick = public.setting_int('tipster_price_pick_min', 5), updated_at = now() where user_id = p_user;
    return 'active';
  end if;

  if v_tp.status = 'qualified' and public.tipster_is_verified(p_user) and public.member_can_transact(v_profile) is null then
    update public.tipster_profiles set status = 'active', unlocked_at = now(), updated_at = now() where user_id = p_user;
    perform public.tipster_notify(p_user, 'Tipster Support unlocked',
      'You hit the streak. Set your prices in Tipster Support so members can follow and copy your picks.',
      '/tipster-support?tab=tipster');
    return 'active';
  elsif v_tp.status = 'qualified' and v_tp.qualified_at > now() - interval '1 minute' then
    perform public.tipster_notify(p_user, 'Streak complete: verify to unlock Tipster Support',
      'You hit the streak. Verify your identity to unlock Tipster Support.', '/account#identity');
  end if;
  return v_tp.status;
end;
$$;

-- Points paid to support an AI tipster go to nobody: the whole charge is retired.
create or replace function public.tipster_resolve_charge(p_charge uuid, p_pay boolean, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_c public.tipster_charges;
  v_fee integer;
begin
  select * into v_c from public.tipster_charges where id = p_charge and status = 'held' for update;
  if not found then return; end if;
  if p_pay then
    if exists (select 1 from public.profiles where id = v_c.tipster_id and is_ai_participant) then
      v_fee := v_c.amount;
    else
      v_fee := least(public.tipster_fee_for(v_c.tipster_id, v_c.amount), v_c.amount);
    end if;
    if v_c.amount - v_fee > 0 then
      insert into public.puntpoints_ledger (user_id, kind, points, ref_id, reason)
      values (v_c.tipster_id, 'tipster_earning', v_c.amount - v_fee, v_c.id::text, left(p_reason, 200));
    end if;
    update public.tipster_charges set status = 'paid', fee = v_fee, resolved_at = now() where id = v_c.id;
  else
    insert into public.puntpoints_ledger (user_id, kind, points, ref_id, reason)
    values (v_c.supporter_id, 'tipster_refund', v_c.amount, v_c.id::text, left(p_reason, 200));
    update public.tipster_charges set status = 'refunded', resolved_at = now() where id = v_c.id;
  end if;
end;
$$;

-- Small edits to existing functions; each fails loudly if the text it expects has changed.
do $do$
declare
  v_def text;
  v_new text;
begin
  v_def := pg_get_functiondef('private.support_tipster(text,text,boolean)'::regprocedure);
  v_new := replace(v_def, 'or public.member_can_transact(v_tipster) is not null then',
    'or (public.member_can_transact(v_tipster) is not null and not (v_tipster.is_ai_participant and not v_tipster.is_banned and public.setting_bool(''tipster_ai_enabled'', false))) then');
  if v_new = v_def then raise exception 'support_tipster not patched'; end if;
  execute v_new;

  v_def := pg_get_functiondef('private.tipster_support_card(text)'::regprocedure);
  v_new := replace(v_def, '''available'', true,', '''available'', true, ''ai'', p.is_ai_participant,');
  if v_new = v_def then raise exception 'tipster_support_card not patched'; end if;
  execute v_new;

  v_def := pg_get_functiondef('private.top_supported_tipsters(integer)'::regprocedure);
  v_new := replace(v_def, '''username'', p.username, ', '''username'', p.username, ''ai'', p.is_ai_participant, ');
  if v_new = v_def then raise exception 'top_supported_tipsters not patched'; end if;
  execute v_new;
end;
$do$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'ai-picks') then perform cron.unschedule('ai-picks'); end if;
  perform cron.schedule('ai-picks', '20 7,13 * * *', 'select public.invoke_cron(''/api/cron/ai-picks'')');
end $$;
