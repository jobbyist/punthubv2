-- Admin > Mini-Leagues & Growth hub (owner, 13 Dec 2026): league operations, 180-day milestones,
-- attorney review tracker and the monthly voucher giveaway. Admin only (RLS + is_admin() checks).
-- The giveaway cannot open or be drawn until its linked attorney review item is 'approved'.

-- 1. Range scoring (the weekly core becomes a wrapper so there is one scoring rule).
create or replace function public.league_scores_range(p_league uuid, p_from date default null, p_to date default null)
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
      and (p_from is null or (p.created_at at time zone 'Africa/Johannesburg')::date >= p_from)
      and (p_to is null or (p.created_at at time zone 'Africa/Johannesburg')::date < p_to)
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
revoke all on function public.league_scores_range(uuid, date, date) from public, anon, authenticated;

create or replace function public.league_scores_core(p_league uuid, p_week date default null)
returns table(user_id uuid, username text, avatar_url text, picks_settled integer, correct integer, points integer, accuracy numeric, ranked boolean)
language sql stable security definer set search_path to 'public' as $$
  select * from public.league_scores_range(p_league, p_week, case when p_week is null then null else p_week + 7 end);
$$;
revoke all on function public.league_scores_core(uuid, date) from public, anon, authenticated;

-- 2. Tables
create table if not exists public.growth_milestones (
  id uuid primary key default gen_random_uuid(),
  phase text not null,
  title text not null,
  metric text,
  target numeric,
  current_value numeric,
  unit text,
  due_date date,
  status text not null default 'planned' check (status in ('planned','on_track','at_risk','done','missed')),
  source text not null default 'proposed' check (source in ('owner','proposed')),
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.legal_review_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  area text not null default 'Mini-Leagues',
  detail text,
  source_ref text,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'open' check (status in ('open','sent_to_counsel','in_review','approved','changes_required','not_needed')),
  counsel_notes text,
  due_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table if not exists public.giveaways (
  id uuid primary key default gen_random_uuid(),
  month_start date not null unique,
  title text not null,
  prize_label text not null default 'OTT voucher',
  prize_value_cap_rand integer not null default 250 check (prize_value_cap_rand between 1 and 5000),
  status text not null default 'awaiting_legal' check (status in ('draft','awaiting_legal','approved','open','closed','drawn')),
  min_picks integer not null default 15 check (min_picks between 3 and 200),
  tier2_members integer not null default 8,
  tier3_members integer not null default 15,
  legal_item_id uuid references public.legal_review_items(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.giveaway_exclusions (
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (giveaway_id, user_id)
);
create table if not exists public.giveaway_draws (
  id uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null unique references public.giveaways(id) on delete restrict,
  drawn_at timestamptz not null default now(),
  witness text not null,
  note text,
  entries_total integer not null,
  snapshot jsonb not null,
  winner_user_id uuid references public.profiles(id) on delete set null
);
create index if not exists giveaway_exclusions_user_idx on public.giveaway_exclusions (user_id);
create index if not exists giveaway_draws_winner_idx on public.giveaway_draws (winner_user_id);
create index if not exists giveaways_legal_idx on public.giveaways (legal_item_id);

do $$ declare t text; begin
  foreach t in array array['growth_milestones','legal_review_items','giveaways','giveaway_exclusions','giveaway_draws'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
create policy growth_milestones_admin on public.growth_milestones for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy legal_review_items_admin on public.legal_review_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy giveaways_admin on public.giveaways for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy giveaway_exclusions_admin on public.giveaway_exclusions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy giveaway_draws_admin_read on public.giveaway_draws for select to authenticated using (public.is_admin());

-- 3. Admin league operations
create or replace function public.admin_growth_metrics()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_week date := (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date;
  v_prev date := (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date;
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', (select count(*) from profiles where role <> 'admin' and not coalesce(is_ai_participant,false) and not is_banned),
    'wap_last_week', (select count(*) from (select p.user_id from predictions p join profiles pr on pr.id = p.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (p.created_at at time zone 'Africa/Johannesburg')::date >= v_prev
          and (p.created_at at time zone 'Africa/Johannesburg')::date < v_prev + 7
        group by p.user_id having count(*) >= 3) w),
    'wap_this_week', (select count(*) from (select p.user_id from predictions p join profiles pr on pr.id = p.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (p.created_at at time zone 'Africa/Johannesburg')::date >= v_week
        group by p.user_id having count(*) >= 3) w),
    'leagues_created', (select count(*) from leagues),
    'leagues_active', (select count(*) from leagues where archived_at is null),
    'league_members', (select count(distinct user_id) from league_members m join leagues l on l.id = m.league_id
        where m.left_at is null and l.archived_at is null),
    'qualified_leagues', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null
        where l.archived_at is null group by l.id having count(*) >= 4) q),
    'size_1_3', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 1 and 3) q),
    'size_4_7', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 4 and 7) q),
    'size_8_14', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 8 and 14) q),
    'size_15_plus', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) >= 15) q),
    'joins_7d', (select count(*) from league_join_events where joined_at >= now() - interval '7 days'),
    'joins_30d', (select count(*) from league_join_events where joined_at >= now() - interval '30 days'),
    'invite_joins_30d', (select count(*) from league_join_events where via = 'invite_link' and joined_at >= now() - interval '30 days'),
    'bonus_awards_last_run', (select coalesce(sum(1),0) from league_bonus_runs where week_start = v_prev and qualified)
  ) into r;
  return r;
end $$;

create or replace function public.admin_leagues_list()
returns table(id uuid, name text, invite_code text, season_key text, captain text, members integer, created_at timestamptz, archived_at timestamptz, ranked_last_week integer)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select l.id, l.name, l.invite_code, l.season_key, pr.username::text,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.created_at, l.archived_at,
    (select b.ranked_members from league_bonus_runs b where b.league_id = l.id order by b.week_start desc limit 1)
  from leagues l left join profiles pr on pr.id = l.owner_id
  order by l.created_at desc limit 300;
end $$;

create or replace function public.admin_league_members(p_league uuid)
returns table(user_id uuid, username text, role text, joined_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select m.user_id, pr.username::text, m.role, m.joined_at
    from league_members m join profiles pr on pr.id = m.user_id
    where m.league_id = p_league and m.left_at is null order by m.joined_at;
end $$;

create or replace function public.admin_league_set_archived(p_league uuid, p_archived boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update leagues set archived_at = case when p_archived then now() else null end where id = p_league;
end $$;

create or replace function public.admin_league_remove_member(p_league uuid, p_user uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from league_members where league_id = p_league and user_id = p_user and role = 'captain' and left_at is null) then
    raise exception 'Archive the league instead of removing its captain';
  end if;
  update league_members set left_at = now() where league_id = p_league and user_id = p_user and left_at is null;
end $$;

create or replace function public.admin_league_regenerate_invite(p_league uuid)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  v := public.gen_invite_code();
  update leagues set invite_code = v where id = p_league;
  return v;
end $$;

-- 4. Giveaway: entries, status, draw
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
         from lg, lateral public.league_scores_range(lg.id, v_from, v_to) s),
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

create or replace function public.admin_giveaway_entries(p_giveaway uuid)
returns table(user_id uuid, username text, settled_picks integer, best_league_size integer, entries integer, excluded boolean)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.giveaway_entries_calc(p_giveaway);
end $$;

create or replace function public.admin_set_giveaway_status(p_giveaway uuid, p_status text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare g giveaways; v_legal text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into g from giveaways where id = p_giveaway;
  if not found then raise exception 'not_found'; end if;
  if g.status = 'drawn' then raise exception 'already_drawn'; end if;
  if p_status in ('approved','open') then
    select status into v_legal from legal_review_items where id = g.legal_item_id;
    if v_legal is distinct from 'approved' then raise exception 'legal_not_approved'; end if;
  end if;
  update giveaways set status = p_status, updated_at = now() where id = p_giveaway;
end $$;

create or replace function public.admin_run_giveaway_draw(p_giveaway uuid, p_witness text, p_note text default null)
returns jsonb language plpgsql security definer set search_path to 'public','auth' as $$
declare g giveaways; v_legal text; v_total int; v_snap jsonb; v_winner uuid; v_name text; v_email text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(trim(coalesce(p_witness,''))) < 2 then raise exception 'witness_required'; end if;
  select * into g from giveaways where id = p_giveaway for update;
  if not found then raise exception 'not_found'; end if;
  if g.status = 'drawn' then raise exception 'already_drawn'; end if;
  if g.status not in ('open','closed') then raise exception 'not_open'; end if;
  select status into v_legal from legal_review_items where id = g.legal_item_id;
  if v_legal is distinct from 'approved' then raise exception 'legal_not_approved'; end if;
  if now() < (g.month_start + interval '1 month')::timestamptz then raise exception 'month_not_over'; end if;

  select coalesce(sum(c.entries),0)::int, coalesce(jsonb_agg(jsonb_build_object('user_id',c.user_id,'username',c.username,'picks',c.settled_picks,'league_size',c.best_league_size,'entries',c.entries)),'[]'::jsonb)
    into v_total, v_snap from public.giveaway_entries_calc(p_giveaway) c where not c.excluded;
  if v_total = 0 then raise exception 'no_entries'; end if;

  -- Weighted random draw (Efraimidis-Spirakis): smallest -ln(u)/entries wins.
  select c.user_id, c.username into v_winner, v_name from public.giveaway_entries_calc(p_giveaway) c
    where not c.excluded order by -ln(1.0 - random()) / c.entries limit 1;
  select u.email into v_email from auth.users u where u.id = v_winner;

  insert into giveaway_draws (giveaway_id, witness, note, entries_total, snapshot, winner_user_id)
    values (p_giveaway, trim(p_witness), nullif(trim(coalesce(p_note,'')),''), v_total, v_snap, v_winner);
  update giveaways set status = 'drawn', updated_at = now() where id = p_giveaway;
  return jsonb_build_object('winner_user_id', v_winner, 'username', v_name, 'email', v_email, 'entries_total', v_total);
end $$;

create or replace function public.giveaway_public()
returns table(month_start date, prize_label text, prize_value_cap_rand integer, min_picks integer, tier2_members integer, tier3_members integer)
language sql stable security definer set search_path to 'public' as $$
  select g.month_start, g.prize_label, g.prize_value_cap_rand, g.min_picks, g.tier2_members, g.tier3_members
  from giveaways g where g.status = 'open' order by g.month_start desc limit 1;
$$;

do $$ declare f text; begin
  foreach f in array array[
    'admin_growth_metrics()','admin_leagues_list()','admin_league_members(uuid)','admin_league_set_archived(uuid,boolean)',
    'admin_league_remove_member(uuid,uuid)','admin_league_regenerate_invite(uuid)','admin_giveaway_entries(uuid)',
    'admin_set_giveaway_status(uuid,text)','admin_run_giveaway_draw(uuid,text,text)','giveaway_public()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;

-- 5. Seeds (editable in Admin). Targets marked 'proposed' are for the owner to confirm.
insert into public.legal_review_items (title, area, detail, source_ref, priority, status, sort_order) values
 ('Monthly OTT voucher giveaway (Puntr-funded, up to R250): rules and CPA s36', 'Giveaway', 'Free automatic entry, humans 18+, Puntr never takes bets. Confirm s36 requirements, rules wording, winner records, POPIA for publishing a username.', 'claude/mini-leagues-monthly-giveaway-brief-2026-12-14.md', 'high', 'open', 1),
 ('Weighted entries: larger Mini-Leagues earn more draw entries (1, 2 or 3)', 'Giveaway', 'Is a free-entry draw weighted by league size a promotional competition or something regulated more tightly? Is there a fairness or sock-puppet concern to address in the rules?', 'Admin > Mini-Leagues & Growth', 'high', 'open', 2),
 ('Weekly Mini-League PuntPoints bonus (+5 / +25, doubled in festive weeks)', 'Mini-Leagues', 'Loyalty points only, no prize. Outside CPA s36?', 'docs/legal-changelog.md 14 Dec 2026', 'medium', 'open', 3),
 ('Showing league mates a member''s username, avatar and results', 'Mini-Leagues', 'Contract basis under POPIA; confirm Terms and Privacy wording (version 2026-12-14-mini-leagues).', 'docs/legal-changelog.md 14 Dec 2026', 'medium', 'open', 4),
 ('PuntPoints v2: points now only for correct picks, no notice period', 'PuntPoints', 'Existing balances untouched. Confirm change-of-terms position.', 'docs/legal-changelog.md 14 Dec 2026', 'medium', 'open', 5),
 ('Public Festive League (opt-in, no prize)', 'Mini-Leagues', 'Owner has not decided. Needs counsel view before any prize is attached.', 'claude/growth-mini-leagues-implementation-2026-12-13.md', 'low', 'open', 6);

insert into public.giveaways (month_start, title, legal_item_id, status, note)
select date '2027-01-01', 'January 2027 Mini-League OTT voucher', (select id from public.legal_review_items where title like 'Monthly OTT voucher giveaway%' limit 1), 'awaiting_legal',
  'Puntr-funded. Not announced. Cannot open until the linked legal item is approved.'
where not exists (select 1 from public.giveaways where month_start = date '2027-01-01');

insert into public.growth_milestones (phase, title, metric, target, unit, due_date, status, source, note, sort_order) values
 ('Days 0-30 (to 12 Jan 2027)', 'Mini-Leagues live', null, null, null, '2026-12-14', 'done', 'owner', 'Live 14 Dec 2026.', 10),
 ('Days 0-30 (to 12 Jan 2027)', 'Sign-up attribution and invite tracking working', null, null, null, '2026-12-18', 'planned', 'owner', 'Campaign Manager CM1.', 20),
 ('Days 0-30 (to 12 Jan 2027)', 'Attorney sign-off on the monthly giveaway', null, null, null, '2027-01-05', 'planned', 'proposed', 'Needed before the first January draw.', 30),
 ('Days 0-30 (to 12 Jan 2027)', 'Leagues created', 'leagues_created', 25, 'leagues', '2027-01-12', 'planned', 'proposed', null, 40),
 ('Days 0-30 (to 12 Jan 2027)', 'Leagues with 4 or more members', 'qualified_leagues', 8, 'leagues', '2027-01-12', 'planned', 'proposed', 'The unit that retains and refers.', 50),
 ('Days 0-30 (to 12 Jan 2027)', 'Registered human members', 'members', 100, 'members', '2027-01-12', 'planned', 'proposed', null, 60),
 ('Days 30-90 (to 14 Mar 2027)', 'First monthly giveaway drawn', null, null, null, '2027-02-05', 'planned', 'proposed', null, 70),
 ('Days 30-90 (to 14 Mar 2027)', 'Leagues with 4 or more members', 'qualified_leagues', 40, 'leagues', '2027-03-13', 'planned', 'proposed', null, 80),
 ('Days 30-90 (to 14 Mar 2027)', 'Gate: Weekly Active Predictors (3+ picks a week)', 'wap', 250, 'WAP', '2027-03-13', 'planned', 'owner', 'Gate 13 Mar 2027: 250+ WAP with W4 retention of 25%+ to scale; 75-250 iterate 60 days; under 75 rethink the format.', 90),
 ('Days 30-90 (to 14 Mar 2027)', 'Gate: week-4 retention', null, 25, '%', '2027-03-13', 'planned', 'owner', 'Enter manually from Analytics.', 100),
 ('Days 90-180 (to 12 Jun 2027)', 'Scale phase budget unlocked (R4,500 a month)', null, null, null, '2027-03-14', 'planned', 'owner', 'Only if the 13 Mar gate is passed.', 110),
 ('Days 90-180 (to 12 Jun 2027)', 'PSL finale campaign (22 May) and UCL final (5 Jun)', null, null, null, '2027-05-22', 'planned', 'owner', null, 120),
 ('Days 90-180 (to 12 Jun 2027)', 'Weekly Active Predictors', 'wap', 500, 'WAP', '2027-06-12', 'planned', 'proposed', 'Proposed stretch target if the gate is passed.', 130),
 ('Days 90-180 (to 12 Jun 2027)', '180-day review', null, null, null, '2027-06-12', 'planned', 'owner', 'Day 180 from 14 Dec 2026.', 140);
