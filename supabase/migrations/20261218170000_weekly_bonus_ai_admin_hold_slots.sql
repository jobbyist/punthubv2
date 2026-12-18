-- Owner decision, 18 Dec 2026: AI profiles and admin accounts keep their rank slots on the weekly board until Puntr
-- reaches 50+ Weekly Active Predictors (WAP). Reverts the re-ranking from 20261218160000: tiers follow the rank members
-- see on the board (what members see is what pays). AI profiles and admin accounts still never receive PuntPoints:
-- their slot is simply not paid. The 4-member league threshold keeps counting humans only.
-- [attorney review] none needed: no change to what is collected, stored or promised. PuntPoints only, never cash.

create or replace function public.award_weekly_top_bonuses(p_week date default null)
returns integer language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_week date; v_boost integer; v_cap integer; v_total integer := 0; v_row record; v_code text;
  v_pts integer; v_got integer; v_streak integer; v_awards integer := 0;
begin
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  if v_week < date '2026-12-14' then return 0; end if;
  if exists (select 1 from weekly_top_bonus_runs where week_start = v_week) then return 0; end if;
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;
  v_cap := 500 * v_boost;
  for v_row in
    select w.user_id, w.rank, (p.is_ai_participant or p.role = 'admin' or p.is_banned) as skip
    from weekly_leaderboard w
    join profiles p on p.id = w.user_id
    where w.week_start = v_week and w.eligible and w.rank is not null and w.rank <= 10
    order by w.rank, w.user_id
  loop
    continue when v_row.skip;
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
    select w.rank, w.username::text, w.picks_settled,
      (case w.rank when 1 then 100 when 2 then 60 when 3 then 40 else 20 end)
        * (case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end)
    from weekly_leaderboard w
    join profiles p on p.id = w.user_id
    where w.week_start = v_week and w.eligible and w.rank is not null and w.rank <= 10
      and not p.is_ai_participant and p.role is distinct from 'admin' and not p.is_banned
    order by w.rank, w.username;
end $$;
revoke all on function public.admin_weekly_top_preview(date) from public, anon;
grant execute on function public.admin_weekly_top_preview(date) to authenticated, service_role;

update public.platform_implementation_tasks
set description = description || E'\n' || '18 Dec 2026 owner decision: AI profiles and admin accounts keep their rank slots on the weekly board until 50+ WAP; they are never paid. Payout tiers follow the displayed rank. League threshold counts humans only.'
where title = 'Weekly top-predictor PuntPoints bonus';
