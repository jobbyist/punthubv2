-- One Festive League (owner request, 25 Dec 2026): nobody, admins included, can start another one.
-- Before this, any new private league made with "Festive season 2026" had more than 50 places, so it would have
-- replaced the public Festive League on the join cards, the pop-up and the homepage, with its private invite link.

-- 1. The public card shows the league Puntr runs, by its key, never the newest one that looks like it.
create or replace function public.festive_league_public()
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select l.name, l.invite_code,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.starts_at, l.ends_at
  from leagues l
  where l.public_key = 'festive-2026' and l.archived_at is null
    and (l.ends_at is null or l.ends_at > now());
$$;

-- 2. No new festive league by any route. Drop this trigger to run one again next year.
create or replace function private.leagues_no_new_festive()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.season_key ilike 'festive%' and (tg_op = 'INSERT' or new.season_key is distinct from old.season_key) then
    raise exception 'festive_closed';
  end if;
  return new;
end $$;
revoke all on function private.leagues_no_new_festive() from public, anon, authenticated;
drop trigger if exists leagues_no_new_festive on public.leagues;
create trigger leagues_no_new_festive before insert or update of season_key on public.leagues
  for each row execute function private.leagues_no_new_festive();

-- 3. Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Mini-Leagues: one Festive League, no new ones',
       'Nobody can start another festive league, checked in the database for members and admins. The join cards, pop-up and homepage always show the public Festive League Puntr runs. The season choice is gone from the start-a-league form and the festive form is gone from Admin > Growth > Leagues.',
       'bug', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Mini-Leagues: one Festive League, no new ones');
