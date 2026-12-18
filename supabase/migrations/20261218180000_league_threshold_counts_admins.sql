-- Owner decision, 18 Dec 2026: admin accounts count toward the 4-member league bonus threshold.
-- Admins hold a slot but are never paid PuntPoints; AI profiles and banned members are not counted or paid.
-- The weekly winner bonus goes to the best-scoring paid (non-admin) member. PuntPoints only, never cash.

create or replace function public.award_league_weekly_bonuses(p_week date default null)
returns integer language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_week date; v_boost integer; v_league record; v_row record; v_ranked integer;
  v_top_points integer; v_top_acc numeric; v_awards integer := 0;
begin
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;
  for v_league in
    select id from leagues
    where archived_at is null and starts_at < (v_week + 7)::timestamptz
      and not exists (select 1 from league_bonus_runs b where b.league_id = leagues.id and b.week_start = v_week)
  loop
    select count(*) into v_ranked
    from league_scores_core(v_league.id, v_week) s
    join profiles pr on pr.id = s.user_id
    where s.ranked and not pr.is_ai_participant and not pr.is_banned;
    insert into league_bonus_runs (league_id, week_start, ranked_members, qualified, boost)
    values (v_league.id, v_week, v_ranked, v_ranked >= 4, v_boost);
    continue when v_ranked < 4;
    select s.points, s.accuracy into v_top_points, v_top_acc
    from league_scores_core(v_league.id, v_week) s
    join profiles pr on pr.id = s.user_id
    where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned
    order by s.points desc, s.accuracy desc limit 1;
    for v_row in
      select s.* from league_scores_core(v_league.id, v_week) s
      join profiles pr on pr.id = s.user_id
      where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned
    loop
      if public.award_points(v_row.user_id, 'league_active', v_league.id::text || ':' || v_week::text, 5 * v_boost) > 0 then
        v_awards := v_awards + 1;
      end if;
      if v_top_points > 0 and v_row.points = v_top_points and v_row.accuracy = v_top_acc then
        if public.award_points(v_row.user_id, 'league_week_win', v_league.id::text || ':' || v_week::text, 25 * v_boost) > 0 then
          v_awards := v_awards + 1;
        end if;
      end if;
    end loop;
  end loop;
  return v_awards;
end $$;

update public.platform_implementation_tasks
set description = description || E'\n' || '18 Dec 2026 owner decision: admin accounts count toward the 4-member league threshold (never paid).'
where title = 'Weekly top-predictor PuntPoints bonus';
