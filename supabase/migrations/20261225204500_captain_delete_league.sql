-- Captains can delete a private Mini-League they started (owner request, 25 Dec 2026).
-- The league closes for everyone at once. It is kept for 30 days in case it was a mistake (an admin can restore it in
-- Admin > Growth > Leagues), then erased. Picks, results and PuntPoints already earned belong to the members and stay.

alter table public.leagues add column if not exists deleted_at timestamptz;
comment on column public.leagues.deleted_at is
  'Set when the captain deleted the league. archived_at is set at the same time. Erased 30 days later by leagues_purge_deleted().';
create index if not exists leagues_deleted_at_idx on public.leagues (deleted_at) where deleted_at is not null;

-- 1. The captain deletes their own private league. Returns how many other members were told. -------------------------
create or replace function public.delete_league(p_league uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare l leagues; v_told integer;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into l from leagues where id = p_league for update;
  if l.id is null then raise exception 'league_not_found'; end if;
  if l.owner_id is distinct from auth.uid() then raise exception 'Only the captain can do that'; end if;
  if l.public_key is not null then raise exception 'public_league'; end if;
  if l.deleted_at is not null then return 0; end if; -- a second tap changes nothing and tells nobody twice
  if l.archived_at is not null then raise exception 'league_not_found'; end if;

  update leagues set archived_at = now(), deleted_at = now() where id = l.id;
  update league_invitations set status = 'cancelled', responded_at = now() where league_id = l.id and status = 'pending';
  update fantasy_leagues set active = false where league_id = l.id and active;

  insert into notifications (title, message, category, target_url, recipient_id, audience, visibility)
  select case when p.language = 'af' then l.name || ' is geskrap' else l.name || ' was deleted' end,
         case when p.language = 'af'
              then 'Die kaptein het hierdie Mini-Liga geskrap. Jou voorspellings, uitslae en die PuntPoints wat jy verdien het, is veilig.'
              else 'Its captain deleted this Mini-League. Your picks, your results and the PuntPoints you have earned are safe.' end,
         'Leagues', '/leagues', m.user_id, 'all', 'members'
    from league_members m join profiles p on p.id = m.user_id
   where m.league_id = l.id and m.left_at is null and m.user_id <> l.owner_id;
  get diagnostics v_told = row_count;
  return v_told;
end $$;
revoke all on function public.delete_league(uuid) from public, anon;
grant execute on function public.delete_league(uuid) to authenticated;

-- 2. A deleted league is closed to its members too: this one check guards the league, member, standings, score and
--    Fantasy Arena reads. Leagues an admin archived keep working as before.
create or replace function public.is_league_member(p_league uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members m join leagues l on l.id = m.league_id
    where m.league_id = p_league and m.user_id = auth.uid() and m.left_at is null and l.deleted_at is null);
$$;

-- A new invite link can't be made for a league that is gone.
create or replace function public.regenerate_invite(p_league uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text := gen_invite_code();
begin
  update leagues set invite_code = c where id = p_league and owner_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'Only the captain can do that'; end if;
  return c;
end $$;

-- 3. Admin: a restore also clears the deletion, and the list says which leagues their captain deleted. ---------------
create or replace function public.admin_league_set_archived(p_league uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update leagues
     set archived_at = case when p_archived then coalesce(archived_at, now()) else null end,
         deleted_at = case when p_archived then deleted_at else null end
   where id = p_league;
end $$;

drop function if exists public.admin_leagues_list();
create function public.admin_leagues_list()
returns table (id uuid, name text, invite_code text, season_key text, captain text, members integer,
  created_at timestamptz, archived_at timestamptz, ranked_last_week integer, origin text, expected_members integer,
  max_members integer, moved_at timestamptz, scoring_mode text, score_picks_7d integer, deleted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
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
          and (l.competitions is null or f.competition = any(l.competitions))) end,
    l.deleted_at
  from leagues l left join profiles pr on pr.id = l.owner_id
  order by l.created_at desc limit 300;
end $$;
revoke all on function public.admin_leagues_list() from public, anon;
grant execute on function public.admin_leagues_list() to authenticated;

-- 4. Thirty days later the league is erased. Rows about it go with it; members' picks and PuntPoints don't hang on it.
create or replace function public.leagues_purge_deleted()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_ids uuid[]; v_n integer;
begin
  select coalesce(array_agg(l.id), '{}') into v_ids from leagues l
   where l.deleted_at < now() - interval '30 days' and l.public_key is null
     and not exists (select 1 from referral_offers o where o.league_id = l.id);
  delete from fantasy_matchups where league_id = any(v_ids); -- the one league table without a foreign key
  delete from leagues where id = any(v_ids);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.leagues_purge_deleted() from public, anon, authenticated;
grant execute on function public.leagues_purge_deleted() to service_role;

-- The job runs as the role that applies this migration, which owns the function (same as dm-purge-expired).
do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('leagues-purge-deleted', '35 1 * * *', 'select public.leagues_purge_deleted()');
  end if;
end $cron$;

-- 5. Terms and Privacy say what deleting a league does. ---------------------------------------------------------------
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-25-delete-league', now(), '/terms'),
  ('privacy', '2026-12-25-delete-league', now(), '/privacy')
on conflict (kind, version) do nothing;

-- 6. Platform Updates. ------------------------------------------------------------------------------------------------
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Mini-Leagues: captains can delete a private league, new leagues hide the member count',
       'A captain deletes their own private league from the league page after a clear confirmation (public leagues never). It closes for everyone at once, other members are told in the app and keep their picks, results and PuntPoints; an admin can restore it for 30 days, then it is erased. A league shows no member count until someone other than the captain joins. Terms and Privacy updated (EN and AF).',
       'feature', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t
  where t.title = 'Mini-Leagues: captains can delete a private league, new leagues hide the member count');
