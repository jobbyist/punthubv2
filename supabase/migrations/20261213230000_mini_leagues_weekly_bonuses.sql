-- Mini-Leagues weekly PuntPoints bonuses (owner approved 13 Dec 2026).
-- A league "qualifies" for a week when 4 or more members ranked (3+ settled picks in that league week).
-- Every ranked member gets league_active (+5); the week's winner (ties share) gets league_week_win (+25).
-- Festive boost: weeks starting 14, 21 and 28 Dec 2026 pay double (+10, +50). Idempotent per league and week.
-- No prize, cash or money is involved: PuntPoints only.

insert into public.point_rules (code, title, points, cap_per_day, cap_per_month, active, sort) values
  ('league_active', 'Mini-League week: 3 or more picks in a league of 4 or more', 5, null, null, true, 12),
  ('league_week_win', 'Win your Mini-League week (league of 4 or more)', 25, null, null, true, 13)
on conflict (code) do nothing;

-- Internal scoring (no membership check); league_standings stays member-only on top of it.
create or replace function public.league_scores_core(p_league uuid, p_week date default null)
returns table(user_id uuid, username text, avatar_url text, picks_settled integer, correct integer, points integer, accuracy numeric, ranked boolean)
language sql stable security definer set search_path to 'public' as $$
  with l as (select * from leagues where id = p_league),
  base as (
    select m.user_id,
      count(*) filter (where r.result in ('won','lost'))::int as picks_settled,
      count(*) filter (where r.result = 'won')::int as correct,
      (count(*) filter (where r.result = 'won')*3
       + count(*) filter (where r.result = 'won' and p.reference_odds >= 2.50))::int as points
    from l
    join league_members m on m.league_id = l.id and m.left_at is null
    left join predictions p on p.user_id = m.user_id and p.created_at >= l.starts_at
      and (l.ends_at is null or p.created_at <= l.ends_at)
      and (p_week is null or (p.created_at at time zone 'Africa/Johannesburg')::date >= p_week
           and (p.created_at at time zone 'Africa/Johannesburg')::date < p_week + 7)
    left join fixtures f on f.id = p.fixture_id and p.created_at < f.kickoff_at
      and (l.competitions is null or f.competition = any(l.competitions))
    left join prediction_results r on r.prediction_id = p.id and f.id is not null
    group by m.user_id
  )
  select b.user_id, pr.username::text, pr.avatar_url, b.picks_settled, b.correct, b.points,
    case when b.picks_settled > 0 then round(100.0*b.correct/b.picks_settled,1) else 0 end,
    b.picks_settled >= 3
  from base b join profiles pr on pr.id = b.user_id
  order by (b.picks_settled >= 3) desc, b.points desc,
    case when b.picks_settled > 0 then b.correct::numeric/b.picks_settled else 0 end desc;
$$;
revoke all on function public.league_scores_core(uuid, date) from public, anon, authenticated;

create or replace function public.league_standings(p_league uuid, p_week date default null)
returns table(user_id uuid, username text, avatar_url text, picks_settled integer, correct integer, points integer, accuracy numeric, ranked boolean)
language sql stable security definer set search_path to 'public' as $$
  select * from public.league_scores_core(p_league, p_week) where public.is_league_member(p_league);
$$;

create table if not exists public.league_bonus_runs (
  league_id uuid not null references public.leagues(id) on delete cascade,
  week_start date not null,
  ranked_members integer not null,
  qualified boolean not null,
  boost integer not null,
  awarded_at timestamptz not null default now(),
  primary key (league_id, week_start)
);
alter table public.league_bonus_runs enable row level security; -- service role only, intentional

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
  -- Previous Monday-Sunday SAST week unless a week is given.
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;

  for v_league in
    select id from leagues
    where archived_at is null and starts_at < (v_week + 7)::timestamptz
      and not exists (select 1 from league_bonus_runs b where b.league_id = leagues.id and b.week_start = v_week)
  loop
    select count(*) into v_ranked from league_scores_core(v_league.id, v_week) where ranked;
    insert into league_bonus_runs (league_id, week_start, ranked_members, qualified, boost)
    values (v_league.id, v_week, v_ranked, v_ranked >= 4, v_boost);
    continue when v_ranked < 4;

    select points, accuracy into v_top_points, v_top_acc
    from league_scores_core(v_league.id, v_week) where ranked order by points desc, accuracy desc limit 1;

    for v_row in select * from league_scores_core(v_league.id, v_week) where ranked loop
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
revoke all on function public.award_league_weekly_bonuses(date) from public, anon, authenticated;

-- Tuesday 06:00 SAST (04:00 UTC): last week's picks have settled.
select cron.schedule('league-weekly-bonuses', '0 4 * * 2', $cron$select public.award_league_weekly_bonuses();$cron$);
