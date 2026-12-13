-- Owner decisions (13 Dec 2026): giveaway entries need a verified identity (admin can switch this off per giveaway),
-- and the public Festive League runs. Public leagues are created by an admin and may be larger than 50.

alter table public.giveaways add column if not exists require_verified boolean not null default true;

alter table public.leagues drop constraint if exists leagues_max_members_check;
alter table public.leagues add constraint leagues_max_members_check check (max_members >= 2 and max_members <= 2000);

create or replace function public.giveaway_entries_calc(p_giveaway uuid)
returns table(user_id uuid, username text, settled_picks integer, best_league_size integer, entries integer, excluded boolean)
language plpgsql stable security definer set search_path to 'public' as $$
declare g giveaways; v_from date; v_to date;
begin
  select * into g from giveaways where id = p_giveaway;
  if not found then return; end if;
  v_from := g.month_start; v_to := (g.month_start + interval '1 month')::date;
  return query
  with lg as (select l.id from leagues l where l.archived_at is null and l.starts_at < v_to::timestamptz),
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

-- Admin creates a public (large) league; the calling admin becomes captain. Returns the invite code.
create or replace function public.admin_create_public_league(p_name text, p_season text, p_starts timestamptz, p_ends timestamptz, p_max integer default 2000)
returns text language plpgsql security definer set search_path to 'public' as $$
declare me profiles; l leagues; base text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_ends is not null and p_ends <= p_starts then raise exception 'bad_dates'; end if;
  select * into me from profiles where id = auth.uid();
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, starts_at, ends_at, max_members)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, p_starts, p_ends, least(greatest(p_max,2),2000))
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l.invite_code;
end $$;
revoke all on function public.admin_create_public_league(text, text, timestamptz, timestamptz, integer) from public, anon;
grant execute on function public.admin_create_public_league(text, text, timestamptz, timestamptz, integer) to authenticated, service_role;

update public.legal_review_items
   set detail = 'Owner approved 13 Dec 2026 (no prize). Open to all 18+ members via a shared link; members see other members'' usernames and results, including strangers. Confirm Privacy wording covers public leagues.',
       updated_at = now()
 where title like 'Public Festive League%';
update public.legal_review_items
   set detail = detail || ' Entries now require an approved identity check (admin can switch this off per giveaway). Confirm this is acceptable under POPIA, given the document is deleted after review.',
       updated_at = now()
 where title like 'Weighted entries%';
