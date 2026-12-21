-- Harden Stacked Picks settlement: idempotent cron, safe marginal pricing, audited manual overrides.

alter table public.stacked_pick_settlement_events
  drop constraint if exists stacked_pick_settlement_events_source_check;
alter table public.stacked_pick_settlement_events
  add constraint stacked_pick_settlement_events_source_check
  check (source in ('auto', 'manual'));

alter table public.stacked_pick_settlement_events
  drop constraint if exists stacked_pick_settlement_once;
create unique index if not exists stacked_pick_settlement_auto_once
  on public.stacked_pick_settlement_events(stacked_pick_id)
  where source = 'auto';

create or replace view public.stacked_pick_history with (security_invoker = true) as
  select sp.id, sp.user_id, sp.fixture_id, sp.legs, sp.model_version,
         sp.pricing_snapshot, sp.combined_probability, sp.combined_odds, sp.created_at,
         se.result, se.units, se.settled_at
  from public.stacked_picks sp
  left join lateral (
    select event.result, event.units, event.settled_at
    from public.stacked_pick_settlement_events event
    where event.stacked_pick_id = sp.id
    order by event.settled_at desc, event.id desc
    limit 1
  ) se on true;
grant select on public.stacked_pick_history to authenticated;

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
    if v_leg_probability <= 0 then
      return jsonb_build_object('ok', false, 'reason', 'combination_not_priced');
    end if;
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
    'decimalOdds', round(1 / nullif((v_leg_probabilities ->> (upper(value ->> 'market') || ':' || lower(value ->> 'selection')))::numeric, 0), 2)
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
  on conflict (stacked_pick_id) where source = 'auto' do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$function$;

select cron.unschedule(jobid)
from cron.job
where jobname = 'settle-stacked-picks';
select cron.schedule('settle-stacked-picks', '10,40 * * * *',
  $$select public.settle_pending_stacked_picks()$$);

notify pgrst, 'reload schema';
