-- admin_leagues_list: keep both the pool-move columns (20261219140500_pool_move.sql) and the Simple score columns
-- (20261219150000_mini_leagues_score_mode.sql). The two migrations were applied in the other order on 19 Dec 2026.
drop function if exists public.admin_leagues_list();
create function public.admin_leagues_list()
returns table(id uuid, name text, invite_code text, season_key text, captain text, members integer,
              created_at timestamptz, archived_at timestamptz, ranked_last_week integer, origin text,
              expected_members integer, max_members integer, moved_at timestamptz, scoring_mode text,
              score_picks_7d integer)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select l.id, l.name, l.invite_code, l.season_key, pr.username::text,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.created_at, l.archived_at,
    (select b.ranked_members from league_bonus_runs b where b.league_id = l.id order by b.week_start desc limit 1),
    l.origin, l.expected_members, l.max_members, l.moved_at,
    l.scoring_mode,
    case when l.scoring_mode = 'score' then
      (select count(*)::int from league_score_picks sp
         join league_members m on m.user_id = sp.user_id and m.league_id = l.id and m.left_at is null
         join fixtures f on f.id = sp.fixture_id
        where sp.created_at > now() - interval '7 days'
          and (l.competitions is null or f.competition = any(l.competitions))) end
  from leagues l left join profiles pr on pr.id = l.owner_id
  order by l.created_at desc limit 300;
end $$;
revoke all on function public.admin_leagues_list() from public, anon;
grant execute on function public.admin_leagues_list() to authenticated;
