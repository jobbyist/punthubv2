-- PSL hub follow-up (19 Dec 2026): Puntr's admins (such as the captain who runs a public league) are left off a public
-- league's table and member count, as they are left out of league bonuses and giveaways.
create or replace function public.public_league(p_key text)
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz, competitions text[])
language sql stable security definer set search_path to 'public' as $$
  select l.name, l.invite_code,
    (select count(*)::int from league_members m join profiles p on p.id = m.user_id
      where m.league_id = l.id and m.left_at is null and p.role is distinct from 'admin'),
    l.starts_at, l.ends_at, l.competitions
  from leagues l
  where l.public_key = lower(trim(p_key)) and l.archived_at is null;
$$;

create or replace function public.public_league_standings(p_key text, p_week date default null, p_limit integer default 50)
returns table(rank bigint, username text, avatar_url text, picks_settled integer, correct integer, points integer, accuracy numeric)
language sql stable security definer set search_path to 'public' as $$
  with l as (select id from leagues where public_key = lower(trim(p_key)) and archived_at is null)
  select row_number() over (order by s.points desc, s.accuracy desc, s.picks_settled desc, s.username asc),
         s.username, s.avatar_url, s.picks_settled, s.correct, s.points, s.accuracy
  from l, lateral public.league_scores_range(l.id, p_week, case when p_week is null then null else p_week + 7 end) s
  join profiles pr on pr.id = s.user_id
  where s.ranked and not pr.is_banned and not coalesce(pr.is_ai_participant, false)
    and pr.role is distinct from 'admin'
  order by 1
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.public_league(text), public.public_league_standings(text, date, integer) from public;
grant execute on function public.public_league(text), public.public_league_standings(text, date, integer) to anon, authenticated;
