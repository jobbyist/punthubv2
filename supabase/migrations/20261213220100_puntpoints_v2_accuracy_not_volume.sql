-- PuntPoints v2: reward accurate picks, not volume (owner approved 13 Dec 2026). Applied to production the same day.
-- Lock = 1 point (10 a week). Settlement pays only correct picks at odds of 1.50 or more (max 15 a week), +50% upset bonus
-- at odds of 2.50 or more, streak bonuses at 3, 5 and 10 correct in a row. Existing balances are untouched. AI participants earn
-- nothing (puntpoints_ledger_skip_ai).

update public.point_rules set points = 1, cap_per_day = null, title = 'Lock a pick (up to 10 a week)', updated_at = now() where code = 'pick_locked';
update public.point_rules set title = 'Your pick lands (correct picks only)', updated_at = now() where code = 'pick_settled';
insert into public.point_rules (code, title, points, cap_per_day, cap_per_month, active, sort) values
 ('pick_upset_bonus', 'Upset bonus: a correct pick at odds of 2.50 or more (+50%)', 1, null, null, true, 8),
 ('streak_3', 'Streak: 3 correct picks in a row', 10, null, null, true, 9),
 ('streak_5', 'Streak: 5 correct picks in a row', 25, null, null, true, 10),
 ('streak_10', 'Streak: 10 correct picks in a row', 60, null, null, true, 11)
on conflict (code) do nothing;

create or replace function public.predictions_award_points()
returns trigger language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare v_week_start timestamptz;
begin
  begin
    v_week_start := (date_trunc('week', now() at time zone 'Africa/Johannesburg')) at time zone 'Africa/Johannesburg';
    if (select count(*) from public.puntpoints_ledger
        where user_id = new.user_id and rule_code = 'pick_locked' and kind = 'award'
          and created_at >= v_week_start) < 10 then
      perform public.award_points(new.user_id, 'pick_locked', new.id::text);
    end if;
    if (select count(*) from public.predictions where user_id = new.user_id) = 1 then
      perform public.award_points(new.user_id, 'first_pick', 'once');
    end if;
  exception when others then
    raise warning 'puntpoints award failed: %', sqlerrm;
  end;
  return new;
end $$;

create or replace function public.settlement_award_points()
returns trigger language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_user uuid; v_value smallint; v_odds numeric; v_week_start timestamptz; v_streak int;
begin
  if new.result = 'won' then
    begin
      select p.user_id, f.pick_points, p.odds into v_user, v_value, v_odds
      from public.predictions p join public.fixtures f on f.id = p.fixture_id
      where p.id = new.prediction_id;
      v_week_start := (date_trunc('week', now() at time zone 'Africa/Johannesburg')) at time zone 'Africa/Johannesburg';
      if coalesce(v_odds, 0) >= 1.50
         and (select count(*) from public.puntpoints_ledger
              where user_id = v_user and rule_code = 'pick_settled' and kind = 'award'
                and created_at >= v_week_start) < 15
         and exists (select 1 from public.puntpoints_ledger l
                     where l.user_id = v_user and l.rule_code = 'pick_locked' and l.kind = 'award'
                       and l.ref_id = new.prediction_id::text)
      then
        perform public.award_points(v_user, 'pick_settled', new.prediction_id::text, v_value);
        if v_odds >= 2.50 then
          perform public.award_points(v_user, 'pick_upset_bonus', new.prediction_id::text, ceil(v_value * 0.5)::int);
        end if;
        with ordered as (
          select r.result, row_number() over (order by r.settled_at desc, r.prediction_id) rn
          from public.prediction_results r join public.predictions p2 on p2.id = r.prediction_id
          where p2.user_id = v_user and r.result in ('won','lost')
        )
        select count(*) into v_streak from ordered
        where result = 'won' and rn < coalesce((select min(rn) from ordered where result = 'lost'), 2147483647);
        if v_streak = 3 then perform public.award_points(v_user, 'streak_3', new.prediction_id::text);
        elsif v_streak = 5 then perform public.award_points(v_user, 'streak_5', new.prediction_id::text);
        elsif v_streak = 10 then perform public.award_points(v_user, 'streak_10', new.prediction_id::text);
        end if;
      end if;
    exception when others then
      raise warning 'puntpoints award failed: %', sqlerrm;
    end;
  end if;
  return new;
end $$;
