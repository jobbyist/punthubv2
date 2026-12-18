-- Weekly bonus plumbing check (18 Dec 2026, ahead of the first payout on Tue 22 Dec 2026).
-- Bug: weekly_leaderboard ranks AI profiles and humans together, and neither payout function excluded AI profiles or
-- admin accounts. An AI profile in the top 10 would take a slot and push humans down a tier; an admin account could be paid.
-- Fix: both bonus jobs now rank and count humans only (no AI profiles, no admin accounts, no banned members).
-- Tiers, caps, festive doubling and the 4-member league threshold are unchanged. PuntPoints only, never cash.

create or replace function public.award_weekly_top_bonuses(p_week date default null)
returns integer language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_week date;
  v_boost integer;
  v_cap integer;
  v_total integer := 0;
  v_row record;
  v_code text;
  v_pts integer;
  v_got integer;
  v_streak integer;
  v_awards integer := 0;
begin
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  if v_week < date '2026-12-14' then return 0; end if;
  if exists (select 1 from weekly_top_bonus_runs where week_start = v_week) then return 0; end if;
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;
  v_cap := 500 * v_boost;

  for v_row in
    select h.user_id, h.hrank as rank
    from (
      select w.user_id,
        rank() over (order by w.units desc, w.roi desc, w.last_pick_at)::integer as hrank
      from weekly_leaderboard w
      join profiles p on p.id = w.user_id
      where w.week_start = v_week and w.eligible
        and not p.is_ai_participant and p.role is distinct from 'admin' and not p.is_banned
    ) h
    where h.hrank <= 10
    order by h.hrank, h.user_id
  loop
    v_code := case v_row.rank when 1 then 'weekly_top_1' when 2 then 'weekly_top_2' when 3 then 'weekly_top_3' else 'weekly_top_10' end;
    v_pts := (case v_row.rank when 1 then 100 when 2 then 60 when 3 then 40 else 20 end) * v_boost;
    exit when v_total + v_pts > v_cap;
    v_got := public.award_points(v_row.user_id, v_code, v_week::text, v_pts);
    if v_got > 0 then
      v_total := v_total + v_got;
      v_awards := v_awards + 1;
      v_streak := 0;
      if exists (select 1 from weekly_top_bonus_runs where week_start = v_week - 7 and user_id = v_row.user_id) then
        v_streak := public.award_points(v_row.user_id, 'weekly_top_streak', v_week::text, 10 * v_boost);
      end if;
      insert into weekly_top_bonus_runs (week_start, user_id, rank, points, streak_bonus)
      values (v_week, v_row.user_id, v_row.rank, v_got, coalesce(v_streak, 0));
    end if;
  end loop;
  return v_awards;
end $$;
revoke all on function public.award_weekly_top_bonuses(date) from public, anon, authenticated;
grant execute on function public.award_weekly_top_bonuses(date) to service_role;

create or replace function public.admin_weekly_top_preview(p_week date default null)
returns table(rank integer, username text, picks_settled integer, points integer)
language plpgsql stable security definer set search_path to 'public','pg_temp' as $$
declare v_week date;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  v_week := coalesce(p_week, (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date);
  return query
    select h.hrank, h.uname, h.settled,
      (case h.hrank when 1 then 100 when 2 then 60 when 3 then 40 else 20 end)
        * (case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end)
    from (
      select w.username::text as uname, w.picks_settled as settled,
        rank() over (order by w.units desc, w.roi desc, w.last_pick_at)::integer as hrank
      from weekly_leaderboard w
      join profiles p on p.id = w.user_id
      where w.week_start = v_week and w.eligible
        and not p.is_ai_participant and p.role is distinct from 'admin' and not p.is_banned
    ) h
    where h.hrank <= 10
    order by h.hrank, h.uname;
end $$;
revoke all on function public.admin_weekly_top_preview(date) from public, anon;
grant execute on function public.admin_weekly_top_preview(date) to authenticated, service_role;

-- League weekly bonuses: the 4-member threshold and the payouts count humans only (no AI profiles, no admin accounts).
create or replace function public.award_league_weekly_bonuses(p_week date default null)
returns integer language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_week date;
  v_boost integer;
  v_league record;
  v_row record;
  v_ranked integer;
  v_top_points integer;
  v_top_acc numeric;
  v_awards integer := 0;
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
    where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned;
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

-- Platform Updates: record the check and the fix on the weekly bonus task.
update public.platform_implementation_tasks
set description = description || E'\n' || '18 Dec 2026 payout check: cron weekly-top-bonuses active (Tue 04:15 UTC = 06:15 SAST), no run errors. Fixed: payout and preview now rank humans only (AI profiles and admin accounts excluded) and the league bonus threshold counts humans only. First payout Tue 22 Dec for the week of 14 Dec.'
where title = 'Weekly top-predictor PuntPoints bonus';
