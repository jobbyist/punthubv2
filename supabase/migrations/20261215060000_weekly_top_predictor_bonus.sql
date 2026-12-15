-- Weekly top-predictor PuntPoints bonus (owner approved 15 Dec 2026).
-- Ranks come from the public weekly_leaderboard (members with the 10 settled picks the board requires).
-- Top 10 earn PuntPoints: 1st +100, 2nd +60, 3rd +40, 4th to 10th +20 (ties share a tier). Two weeks running in the
-- top 10 adds +10. Weekly cap 500 (1,000 in the festive weeks starting 14, 21 and 28 Dec 2026, which pay double).
-- PuntPoints only: never cash. award_points() already skips members who are under 18, banned, paused or on a break.
-- The first week paid is the week starting 14 Dec 2026, on Tuesday 22 Dec.

insert into public.point_rules (code, title, points, cap_per_day, cap_per_month, active, sort) values
  ('weekly_top_1', 'Weekly top predictors: 1st place', 100, null, null, true, 14),
  ('weekly_top_2', 'Weekly top predictors: 2nd place', 60, null, null, true, 15),
  ('weekly_top_3', 'Weekly top predictors: 3rd place', 40, null, null, true, 16),
  ('weekly_top_10', 'Weekly top predictors: 4th to 10th place', 20, null, null, true, 17),
  ('weekly_top_streak', 'Weekly top predictors: top 10 two weeks running', 10, null, null, true, 18)
on conflict (code) do nothing;

create table if not exists public.weekly_top_bonus_runs (
  week_start date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  rank integer not null,
  points integer not null,
  streak_bonus integer not null default 0,
  awarded_at timestamptz not null default now(),
  primary key (week_start, user_id)
);
alter table public.weekly_top_bonus_runs enable row level security;
create policy weekly_top_bonus_own on public.weekly_top_bonus_runs for select to authenticated using (user_id = auth.uid());
create policy weekly_top_bonus_admin on public.weekly_top_bonus_runs for select to authenticated using (public.is_admin());
grant select on public.weekly_top_bonus_runs to authenticated;
grant all on public.weekly_top_bonus_runs to service_role;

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
    select user_id, rank from weekly_leaderboard
    where week_start = v_week and eligible and rank is not null and rank <= 10
    order by rank, user_id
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

-- Admin preview: who would be paid for a week, without paying.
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
    where w.week_start = v_week and w.eligible and w.rank is not null and w.rank <= 10
    order by w.rank, w.username;
end $$;
revoke all on function public.admin_weekly_top_preview(date) from public, anon;
grant execute on function public.admin_weekly_top_preview(date) to authenticated, service_role;

-- Tuesday 06:15 SAST (04:15 UTC), after the league bonuses.
select cron.schedule('weekly-top-bonuses', '15 4 * * 2', $cron$select public.award_weekly_top_bonuses();$cron$);
