-- Public Festive League card on /leagues: returns the newest admin-created public festive league (cap above 50).
create or replace function public.festive_league_public()
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select l.name, l.invite_code,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.starts_at, l.ends_at
  from leagues l
  where l.season_key = 'festive-2026' and l.max_members > 50 and l.archived_at is null
    and (l.ends_at is null or l.ends_at > now())
  order by l.created_at desc limit 1;
$$;
revoke all on function public.festive_league_public() from public;
grant execute on function public.festive_league_public() to anon, authenticated;
