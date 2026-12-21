-- Stacked Picks: same-fixture soccer market combinations priced from PFIE's
-- joint scoreline distribution, then settled from the authoritative fixture score.
create table if not exists public.stacked_picks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  fixture_id uuid not null references public.fixtures(id) on delete restrict,
  legs jsonb not null check (jsonb_typeof(legs) = 'array' and jsonb_array_length(legs) between 2 and 3),
  model_version text not null,
  pricing_snapshot jsonb not null,
  combined_probability numeric(12, 10) not null check (combined_probability > 0 and combined_probability < 1),
  combined_odds numeric(10, 2) not null check (combined_odds between 1.01 and 1000),
  created_at timestamptz not null default now(),
  constraint stacked_picks_once_per_combo unique (user_id, fixture_id, legs)
);

create index if not exists stacked_picks_fixture_created_idx
  on public.stacked_picks(fixture_id, created_at desc);
create index if not exists stacked_picks_user_created_idx
  on public.stacked_picks(user_id, created_at desc);

alter table public.stacked_picks enable row level security;
drop policy if exists stacked_picks_select_own on public.stacked_picks;
create policy stacked_picks_select_own on public.stacked_picks
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.stacked_picks from anon, authenticated;
grant select on public.stacked_picks to authenticated;
grant all on public.stacked_picks to service_role;

-- Settlement is a separate append-only ledger, matching the integrity model used by ordinary picks.
create table if not exists public.stacked_pick_settlement_events (
  id uuid primary key default gen_random_uuid(),
  stacked_pick_id uuid not null references public.stacked_picks(id) on delete restrict,
  result text not null check (result in ('won', 'lost', 'void')),
  units numeric(12, 2) not null,
  source text not null default 'auto' check (source = 'auto'),
  settled_at timestamptz not null default now(),
  constraint stacked_pick_settlement_once unique (stacked_pick_id),
  constraint stacked_pick_settlement_units check (
    (result = 'won' and units > 0) or (result = 'lost' and units = -1) or (result = 'void' and units = 0)
  )
);
create index if not exists stacked_pick_settlement_recent_idx
  on public.stacked_pick_settlement_events(stacked_pick_id, settled_at desc);
alter table public.stacked_pick_settlement_events enable row level security;
drop policy if exists stacked_pick_settlement_select_own on public.stacked_pick_settlement_events;
create policy stacked_pick_settlement_select_own on public.stacked_pick_settlement_events
  for select to authenticated using (
    exists (
      select 1 from public.stacked_picks sp
      where sp.id = stacked_pick_id and sp.user_id = (select auth.uid())
    )
  );
revoke all on public.stacked_pick_settlement_events from anon, authenticated;
grant select on public.stacked_pick_settlement_events to authenticated;
grant all on public.stacked_pick_settlement_events to service_role;
create trigger stacked_pick_settlement_append_only
  before update or delete on public.stacked_pick_settlement_events
  for each row execute function public.forbid_mutation();

create or replace view public.stacked_pick_history with (security_invoker = true) as
  select sp.id, sp.user_id, sp.fixture_id, sp.legs, sp.model_version,
         sp.pricing_snapshot, sp.combined_probability, sp.combined_odds, sp.created_at,
         se.result, se.units, se.settled_at
  from public.stacked_picks sp
  left join public.stacked_pick_settlement_events se on se.stacked_pick_id = sp.id;
grant select on public.stacked_pick_history to authenticated;

-- This function is the single pricing source used by both the quote and lock RPCs.
-- It sums the joint scoreline probability for all selected outcomes; it never
-- multiplies the single-market probabilities or independent decimal prices.
create or replace function public.compute_stacked_pick_price(p_fixture_id uuid, p_legs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_fixture public.fixtures;
  v_expected jsonb;
  v_model_version text;
  v_predicted_at timestamptz;
  v_home_xg numeric;
  v_away_xg numeric;
  v_home_probs numeric[];
  v_away_probs numeric[];
  v_total numeric := 0;
  v_joint numeric := 0;
  v_weight numeric;
  v_home_probability numeric := 0;
  v_away_probability numeric := 0;
  v_home_score integer;
  v_away_score integer;
  v_i integer;
  v_leg jsonb;
  v_market text;
  v_selection text;
  v_leg_probability numeric;
  v_leg_probabilities jsonb := '{}'::jsonb;
  v_all_hit boolean;
  v_key text;
  v_price numeric;
  v_quote_legs jsonb;
begin
  if p_legs is null or jsonb_typeof(p_legs) <> 'array'
     or jsonb_array_length(p_legs) not between 2 and 3 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_legs');
  end if;

  select * into v_fixture from public.fixtures where id = p_fixture_id;
  if not found or v_fixture.sport <> 'soccer' then
    return jsonb_build_object('ok', false, 'reason', 'fixture_unavailable');
  end if;
  if v_fixture.status <> 'scheduled' or v_fixture.kickoff_at <= clock_timestamp() then
    return jsonb_build_object('ok', false, 'reason', 'fixture_locked');
  end if;

  for v_leg in select value from jsonb_array_elements(p_legs)
  loop
    v_market := upper(coalesce(v_leg ->> 'market', ''));
    v_selection := lower(coalesce(v_leg ->> 'selection', ''));
    if not (
      (v_market = '1X2' and v_selection in ('home', 'draw', 'away'))
      or (v_market = 'BTTS' and v_selection in ('yes', 'no'))
      or (v_market = 'OU25' and v_selection in ('over', 'under'))
    ) then
      return jsonb_build_object('ok', false, 'reason', 'invalid_selection');
    end if;
  end loop;

  if (
    select count(distinct upper(value ->> 'market'))
    from jsonb_array_elements(p_legs)
  ) <> jsonb_array_length(p_legs) then
    return jsonb_build_object('ok', false, 'reason', 'duplicate_market');
  end if;

  select expected_goals, model_version, predicted_at
    into v_expected, v_model_version, v_predicted_at
  from public.pfie_match_model_predictions
  where fixture_id = p_fixture_id
    and model_version = 'puntr-match-v2.0.0'
    and predicted_at > clock_timestamp() - interval '48 hours'
  order by predicted_at desc
  limit 1;

  if v_expected is null then
    return jsonb_build_object('ok', false, 'reason', 'model_unavailable');
  end if;

  v_home_xg := (v_expected ->> 'home')::numeric;
  v_away_xg := (v_expected ->> 'away')::numeric;
  if v_home_xg is null or v_away_xg is null
     or v_home_xg < 0.1 or v_away_xg < 0.1
     or v_home_xg > 6 or v_away_xg > 6 then
    return jsonb_build_object('ok', false, 'reason', 'model_unavailable');
  end if;

  -- Poisson score probabilities for 0..10 goals, normalised below to account for the tiny tail.
  v_home_probs := array_fill(0::numeric, array[11]);
  v_away_probs := array_fill(0::numeric, array[11]);
  v_home_probs[1] := exp(-v_home_xg);
  v_away_probs[1] := exp(-v_away_xg);
  for v_i in 1..10 loop
    v_home_probs[v_i + 1] := v_home_probs[v_i] * v_home_xg / v_i;
    v_away_probs[v_i + 1] := v_away_probs[v_i] * v_away_xg / v_i;
  end loop;

  for v_home_score in 0..10 loop
    for v_away_score in 0..10 loop
      v_weight := v_home_probs[v_home_score + 1] * v_away_probs[v_away_score + 1];
      v_total := v_total + v_weight;
      v_all_hit := true;
      for v_leg in select value from jsonb_array_elements(p_legs)
      loop
        v_market := upper(v_leg ->> 'market');
        v_selection := lower(v_leg ->> 'selection');
        if not (
          (v_market = '1X2' and (
            (v_selection = 'home' and v_home_score > v_away_score)
            or (v_selection = 'draw' and v_home_score = v_away_score)
            or (v_selection = 'away' and v_home_score < v_away_score)
          ))
          or (v_market = 'BTTS' and (
            (v_selection = 'yes' and v_home_score > 0 and v_away_score > 0)
            or (v_selection = 'no' and (v_home_score = 0 or v_away_score = 0))
          ))
          or (v_market = 'OU25' and (
            (v_selection = 'over' and v_home_score + v_away_score >= 3)
            or (v_selection = 'under' and v_home_score + v_away_score <= 2)
          ))
        ) then
          v_all_hit := false;
        end if;
      end loop;
      if v_all_hit then v_joint := v_joint + v_weight; end if;
    end loop;
  end loop;

  if v_total <= 0 or v_joint <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'combination_not_priced');
  end if;

  -- Marginal leg probabilities are derived from the same scoreline grid for display only.
  for v_leg in select value from jsonb_array_elements(p_legs)
  loop
    v_market := upper(v_leg ->> 'market');
    v_selection := lower(v_leg ->> 'selection');
    v_leg_probability := 0;
    for v_home_score in 0..10 loop
      for v_away_score in 0..10 loop
        if (
          (v_market = '1X2' and (
            (v_selection = 'home' and v_home_score > v_away_score)
            or (v_selection = 'draw' and v_home_score = v_away_score)
            or (v_selection = 'away' and v_home_score < v_away_score)
          ))
          or (v_market = 'BTTS' and (
            (v_selection = 'yes' and v_home_score > 0 and v_away_score > 0)
            or (v_selection = 'no' and (v_home_score = 0 or v_away_score = 0))
          ))
          or (v_market = 'OU25' and (
            (v_selection = 'over' and v_home_score + v_away_score >= 3)
            or (v_selection = 'under' and v_home_score + v_away_score <= 2)
          ))
        ) then
          v_leg_probability := v_leg_probability
            + v_home_probs[v_home_score + 1] * v_away_probs[v_away_score + 1];
        end if;
      end loop;
    end loop;
    v_key := v_market || ':' || v_selection;
    v_leg_probabilities := jsonb_set(
      v_leg_probabilities,
      array[v_key],
      to_jsonb(v_leg_probability / v_total),
      true
    );
  end loop;

  v_price := round(1 / (v_joint / v_total), 2);
  if v_price < 1.01 or v_price > 1000 then
    return jsonb_build_object('ok', false, 'reason', 'combination_out_of_range');
  end if;

  select jsonb_agg(jsonb_build_object(
    'market', upper(value ->> 'market'),
    'selection', lower(value ->> 'selection'),
    'impliedProbability', (v_leg_probabilities ->> (upper(value ->> 'market') || ':' || lower(value ->> 'selection')))::numeric,
    'decimalOdds', round(1 / ((v_leg_probabilities ->> (upper(value ->> 'market') || ':' || lower(value ->> 'selection')))::numeric), 2)
  ))
  into v_quote_legs
  from jsonb_array_elements(p_legs);

  return jsonb_build_object(
    'ok', true,
    'fixtureId', p_fixture_id,
    'modelVersion', v_model_version,
    'modelPredictedAt', v_predicted_at,
    'expectedGoals', jsonb_build_object('home', v_home_xg, 'away', v_away_xg),
    'impliedProbability', v_joint / v_total,
    'decimalOdds', v_price,
    'legs', v_quote_legs,
    'pricingMethod', 'pfie_joint_scoreline_probability'
  );
end;
$function$;

revoke all on function public.compute_stacked_pick_price(uuid, jsonb) from public, anon, authenticated;

create or replace function public.quote_stacked_pick(p_fixture_id uuid, p_legs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_puntr_access_allowed() then
    raise exception 'account_restricted';
  end if;
  return public.compute_stacked_pick_price(p_fixture_id, p_legs);
end;
$function$;

revoke all on function public.quote_stacked_pick(uuid, jsonb) from public, anon;
grant execute on function public.quote_stacked_pick(uuid, jsonb) to authenticated;

create or replace function public.create_stacked_pick(p_fixture_id uuid, p_legs jsonb)
returns public.stacked_picks
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_email_confirmed_at timestamptz;
  v_day_start timestamptz;
  v_price jsonb;
  v_row public.stacked_picks;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not public.is_puntr_access_allowed() then raise exception 'account_restricted'; end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found or not v_profile.is_18_attested or v_profile.is_banned then
    raise exception 'account_restricted';
  end if;
  if v_profile.posting_paused_until is not null and v_profile.posting_paused_until > clock_timestamp() then
    raise exception 'account_restricted';
  end if;

  select email_confirmed_at into v_email_confirmed_at
  from auth.users where id = v_uid;
  if v_email_confirmed_at is null then raise exception 'email_not_confirmed'; end if;

  v_price := public.compute_stacked_pick_price(p_fixture_id, p_legs);
  if coalesce((v_price ->> 'ok')::boolean, false) is not true then
    raise exception 'stacked_pick_%', coalesce(v_price ->> 'reason', 'unavailable');
  end if;

  v_day_start := date_trunc('day', clock_timestamp() at time zone 'Africa/Johannesburg')
    at time zone 'Africa/Johannesburg';
  if (
    (select count(*) from public.predictions where user_id = v_uid and created_at >= v_day_start)
    + (select count(*) from public.stacked_picks where user_id = v_uid and created_at >= v_day_start)
  ) >= 30 then
    raise exception 'daily_limit';
  end if;

  insert into public.stacked_picks (
    user_id, fixture_id, legs, model_version, pricing_snapshot,
    combined_probability, combined_odds
  ) values (
    v_uid, p_fixture_id, p_legs,
    v_price ->> 'modelVersion',
    v_price,
    (v_price ->> 'impliedProbability')::numeric,
    (v_price ->> 'decimalOdds')::numeric
  )
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    raise exception 'duplicate_stacked_pick';
end;
$function$;

revoke all on function public.create_stacked_pick(uuid, jsonb) from public, anon;
grant execute on function public.create_stacked_pick(uuid, jsonb) to authenticated;

-- A stacked pick is won only when every selected outcome wins. All supported
-- markets are full-time soccer markets and settle from the canonical fixture score.
create or replace function public.settle_stacked_picks_after_fixture()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if new.status = 'finished' and (new.home_score is null or new.away_score is null) then
    return new;
  end if;
  if new.status not in ('finished', 'postponed', 'abandoned', 'cancelled') then
    return new;
  end if;

  update public.stacked_picks sp
  set result = case
        when new.status in ('postponed', 'abandoned', 'cancelled') then 'void'
        when not exists (
          select 1
          from jsonb_array_elements(sp.legs) leg(value)
          where case upper(leg.value ->> 'market')
            when '1X2' then case lower(leg.value ->> 'selection')
              when 'home' then new.home_score > new.away_score
              when 'draw' then new.home_score = new.away_score
              when 'away' then new.home_score < new.away_score
              else false end
            when 'BTTS' then case lower(leg.value ->> 'selection')
              when 'yes' then new.home_score > 0 and new.away_score > 0
              when 'no' then new.home_score = 0 or new.away_score = 0
              else false end
            when 'OU25' then case lower(leg.value ->> 'selection')
              when 'over' then new.home_score + new.away_score >= 3
              when 'under' then new.home_score + new.away_score <= 2
              else false end
            else false
          end is not true
        ) then 'won'
        else 'lost'
      end,
      units = case
        when new.status in ('postponed', 'abandoned', 'cancelled') then 0
        when not exists (
          select 1
          from jsonb_array_elements(sp.legs) leg(value)
          where case upper(leg.value ->> 'market')
            when '1X2' then case lower(leg.value ->> 'selection')
              when 'home' then new.home_score > new.away_score
              when 'draw' then new.home_score = new.away_score
              when 'away' then new.home_score < new.away_score
              else false end
            when 'BTTS' then case lower(leg.value ->> 'selection')
              when 'yes' then new.home_score > 0 and new.away_score > 0
              when 'no' then new.home_score = 0 or new.away_score = 0
              else false end
            when 'OU25' then case lower(leg.value ->> 'selection')
              when 'over' then new.home_score + new.away_score >= 3
              when 'under' then new.home_score + new.away_score <= 2
              else false end
            else false
          end is not true
        ) then sp.combined_odds - 1
        else -1
      end,
      settled_at = clock_timestamp()
  where sp.fixture_id = new.id and sp.result is null;

  return new;
end;
$function$;

drop trigger if exists fixtures_settle_stacked_picks on public.fixtures;
create trigger fixtures_settle_stacked_picks
  after update of status, home_score, away_score on public.fixtures
  for each row execute function public.settle_stacked_picks_after_fixture();

revoke all on function public.settle_stacked_picks_after_fixture() from public, anon, authenticated;

create or replace function public.settle_stacked_pick_fixture(p_fixture_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_fixture public.fixtures;
  v_inserted integer;
begin
  select * into v_fixture from public.fixtures where id = p_fixture_id;
  if not found then return 0; end if;
  -- Match the regular picks' 72-hour postponement window so an event that is rescheduled
  -- is not prematurely voided.
  if v_fixture.status = 'postponed'
     and v_fixture.kickoff_at > clock_timestamp() - interval '72 hours' then
    return 0;
  end if;
  if v_fixture.status = 'finished'
     and (v_fixture.home_score is null or v_fixture.away_score is null) then
    return 0;
  end if;
  if v_fixture.status not in ('finished', 'postponed', 'abandoned', 'cancelled') then
    return 0;
  end if;

  insert into public.stacked_pick_settlement_events (stacked_pick_id, result, units, source)
  select
    sp.id,
    case
      when v_fixture.status in ('postponed', 'abandoned', 'cancelled') then 'void'
      when not exists (
        select 1
        from jsonb_array_elements(sp.legs) leg(value)
        where case upper(leg.value ->> 'market')
          when '1X2' then case lower(leg.value ->> 'selection')
            when 'home' then v_fixture.home_score > v_fixture.away_score
            when 'draw' then v_fixture.home_score = v_fixture.away_score
            when 'away' then v_fixture.home_score < v_fixture.away_score
            else false end
          when 'BTTS' then case lower(leg.value ->> 'selection')
            when 'yes' then v_fixture.home_score > 0 and v_fixture.away_score > 0
            when 'no' then v_fixture.home_score = 0 or v_fixture.away_score = 0
            else false end
          when 'OU25' then case lower(leg.value ->> 'selection')
            when 'over' then v_fixture.home_score + v_fixture.away_score >= 3
            when 'under' then v_fixture.home_score + v_fixture.away_score <= 2
            else false end
          else false
        end is not true
      ) then 'won'
      else 'lost'
    end,
    case
      when v_fixture.status in ('postponed', 'abandoned', 'cancelled') then 0
      when not exists (
        select 1
        from jsonb_array_elements(sp.legs) leg(value)
        where case upper(leg.value ->> 'market')
          when '1X2' then case lower(leg.value ->> 'selection')
            when 'home' then v_fixture.home_score > v_fixture.away_score
            when 'draw' then v_fixture.home_score = v_fixture.away_score
            when 'away' then v_fixture.home_score < v_fixture.away_score
            else false end
          when 'BTTS' then case lower(leg.value ->> 'selection')
            when 'yes' then v_fixture.home_score > 0 and v_fixture.away_score > 0
            when 'no' then v_fixture.home_score = 0 or v_fixture.away_score = 0
            else false end
          when 'OU25' then case lower(leg.value ->> 'selection')
            when 'over' then v_fixture.home_score + v_fixture.away_score >= 3
            when 'under' then v_fixture.home_score + v_fixture.away_score <= 2
            else false end
          else false
        end is not true
      ) then sp.combined_odds - 1
      else -1
    end,
    'auto'
  from public.stacked_picks sp
  where sp.fixture_id = p_fixture_id
    and not exists (
      select 1 from public.stacked_pick_settlement_events se
      where se.stacked_pick_id = sp.id
    )
  on conflict (stacked_pick_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$function$;

revoke all on function public.settle_stacked_pick_fixture(uuid) from public, anon, authenticated;

create or replace function public.settle_pending_stacked_picks()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_total integer := 0;
  v_id uuid;
begin
  for v_id in
    select id from public.fixtures
    where status in ('finished', 'abandoned', 'cancelled')
       or (status = 'postponed' and kickoff_at <= clock_timestamp() - interval '72 hours')
  loop
    v_total := v_total + public.settle_stacked_pick_fixture(v_id);
  end loop;
  return v_total;
end;
$function$;
revoke all on function public.settle_pending_stacked_picks() from public, anon, authenticated;

create or replace function public.settle_stacked_picks_after_fixture()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  perform public.settle_stacked_pick_fixture(new.id);
  return new;
end;
$function$;
revoke all on function public.settle_stacked_picks_after_fixture() from public, anon, authenticated;

drop trigger if exists fixtures_settle_stacked_picks on public.fixtures;
create trigger fixtures_settle_stacked_picks
  after update of status, home_score, away_score, kickoff_at on public.fixtures
  for each row execute function public.settle_stacked_picks_after_fixture();

-- Also catches postponements once their 72-hour reschedule window expires.
select cron.schedule('settle-stacked-picks', '10,40 * * * *',
  $$select public.settle_pending_stacked_picks()$$);

notify pgrst, 'reload schema';
