-- Make Puntr the home of the Betway Premiership (owner request, 19 Dec 2026; Comparisons tab, "Own the Betway
-- Premiership"). Adds public leagues with a stable key, the public PSL season league, public read functions for the
-- PSL hub, and the twice-daily job that writes free PUNT AI previews for upcoming PSL matches.
-- No member notification, email or Newsroom article is sent by this migration.

-- 1. Public leagues get a stable key the site can look them up by (Mini-Leagues stay private: key is null).
alter table public.leagues add column if not exists public_key text;
alter table public.leagues drop constraint if exists leagues_public_key_format;
alter table public.leagues add constraint leagues_public_key_format
  check (public_key is null or public_key ~ '^[a-z0-9-]{3,40}$');
create unique index if not exists leagues_public_key_idx on public.leagues(public_key) where public_key is not null;

-- The Festive League is already public: give it a key so it stops counting toward the 3-league limit too.
update public.leagues set public_key = 'festive-2026'
 where season_key = 'festive-2026' and max_members > 50 and public_key is null
   and id = (select id from public.leagues where season_key = 'festive-2026' and max_members > 50
             order by created_at desc limit 1);

-- 2. The public PSL season league: Betway Premiership picks only, from launch (1 Dec 2026) to 31 May 2027 (SAST).
-- Captain: the admin who runs the Festive League, otherwise the first admin.
do $$
declare v_owner uuid; v_league uuid;
begin
  if exists (select 1 from public.leagues where public_key = 'psl-2026-27') then return; end if;
  select owner_id into v_owner from public.leagues where public_key = 'festive-2026';
  if v_owner is null then
    select id into v_owner from public.profiles where role = 'admin' order by created_at limit 1;
  end if;
  if v_owner is null then raise notice 'psl league: no admin profile, skipped'; return; end if;
  insert into public.leagues(name, slug, owner_id, invite_code, season_key, starts_at, ends_at, competitions,
                             max_members, public_key)
  values ('PSL Season League 2026/27', 'psl-season-league-2026-27', v_owner, public.gen_invite_code(),
          'psl-2026-27', timestamptz '2026-12-01 00:00:00+02', timestamptz '2027-05-31 23:59:59+02',
          array['Betway Premiership'], 2000, 'psl-2026-27')
  returning id into v_league;
  insert into public.league_members(league_id, user_id, role) values (v_league, v_owner, 'captain')
    on conflict do nothing;
end $$;

-- 3. Public leagues never count toward the 3 leagues a member can be in when they start their own.
create or replace function public.create_league(p_name text, p_season text default 'ongoing', p_competitions text[] default null)
returns public.leagues language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; base text;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.is_ai_participant then raise exception 'AI profiles cannot create leagues'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  if (select count(*) from league_members m join leagues g on g.id=m.league_id
      where m.user_id = me.id and m.left_at is null and g.archived_at is null and g.public_key is null) >= 3 then
    raise exception 'You can be in up to 3 leagues';
  end if;
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, competitions)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, p_competitions)
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l;
end $$;

-- 4. Giveaway weighting rewards members for growing their own league. A 2,000-member PSL league would put every
-- member in the top tier, so PSL public leagues are left out of it. The Festive League keeps its current treatment.
create or replace function public.giveaway_entries_calc(p_giveaway uuid)
returns table(user_id uuid, username text, settled_picks integer, best_league_size integer, entries integer, excluded boolean)
language plpgsql stable security definer set search_path to 'public' as $$
declare g giveaways; v_from date; v_to date;
begin
  select * into g from giveaways where id = p_giveaway;
  if not found then return; end if;
  v_from := g.month_start; v_to := (g.month_start + interval '1 month')::date;
  return query
  with lg as (select l.id from leagues l where l.archived_at is null and l.starts_at < v_to::timestamptz
                and coalesce(l.public_key, '') not like 'psl-%'),
  sc as (select lg.id as league_id, s.user_id, s.username, s.picks_settled
         from lg, lateral public.league_scores_range(lg.id, v_from, v_to) s
         where not g.require_verified
            or exists (select 1 from identity_verifications iv where iv.user_id = s.user_id and iv.status = 'approved')),
  q as (select sc.league_id, count(*) filter (where sc.picks_settled >= g.min_picks)::int as qualifying from sc group by sc.league_id),
  per as (select sc.user_id, sc.username, sc.picks_settled, q.qualifying,
            case when q.qualifying >= g.tier3_members then 3 when q.qualifying >= g.tier2_members then 2 else 1 end as tier
          from sc join q on q.league_id = sc.league_id
          where sc.picks_settled >= g.min_picks and q.qualifying >= 4),
  best as (select per.user_id, max(per.username) as username, max(per.picks_settled)::int as picks,
             max(per.qualifying)::int as size, max(per.tier)::int as tier from per group by per.user_id)
  select b.user_id, b.username, b.picks, b.size, b.tier,
         exists (select 1 from giveaway_exclusions e where e.giveaway_id = p_giveaway and e.user_id = b.user_id)
  from best b join profiles pr on pr.id = b.user_id
  where pr.is_18_attested and not pr.is_banned and not coalesce(pr.is_ai_participant,false)
    and not coalesce(pr.responsible_play_locked,false) and pr.role <> 'admin'
  order by b.tier desc, b.picks desc;
end $$;
revoke all on function public.giveaway_entries_calc(uuid) from public, anon, authenticated;

-- 5. Public reads for the PSL hub. Only public leagues; usernames and pick counts, as on the public leaderboards.
create or replace function public.public_league(p_key text)
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz, competitions text[])
language sql stable security definer set search_path to 'public' as $$
  select l.name, l.invite_code,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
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
  order by 1
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.public_league(text), public.public_league_standings(text, date, integer) from public;
grant execute on function public.public_league(text), public.public_league_standings(text, date, integer) to anon, authenticated;

-- 6. Free PUNT AI previews for upcoming PSL matches: 07:15 and 17:15 SAST. The job stops at PUNT AI's own spend
-- ceilings and its per-run cap.
select cron.unschedule('psl-previews') where exists (select 1 from cron.job where jobname = 'psl-previews');
select cron.schedule('psl-previews', '15 5,15 * * *', $$select public.invoke_cron('/api/cron/psl-previews', 120000)$$);

-- 7. Terms (public leagues, free PSL previews) and Privacy (public league tables) changed with this release.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-19-psl-public-leagues', now(), '/terms'),
  ('privacy', '2026-12-19-public-leagues', now(), '/privacy')
on conflict (kind, version) do nothing;
