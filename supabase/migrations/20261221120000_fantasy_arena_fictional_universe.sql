-- Fantasy Arena 3.0 — fictional sports universe foundation.
-- All clubs, athletes, competitions and fixtures are original Puntr simulation assets.
-- No real-world athlete or club data is imported.

create table if not exists public.fantasy_clubs (
  id uuid primary key default gen_random_uuid(),
  sport text not null check (sport in ('soccer','rugby','basketball')),
  slug text not null unique,
  name text not null,
  short_code text not null,
  home_region text not null,
  primary_color text not null,
  secondary_color text not null,
  is_fictional boolean not null default true check (is_fictional),
  created_at timestamptz not null default now()
);

create table if not exists public.fantasy_players (
  id uuid primary key default gen_random_uuid(),
  sport text not null check (sport in ('soccer','rugby','basketball')),
  club_id uuid not null references public.fantasy_clubs(id) on delete restrict,
  slug text not null unique,
  display_name text not null,
  position text not null,
  overall_rating smallint not null check (overall_rating between 40 and 99),
  salary integer not null check (salary between 1 and 1000),
  attributes jsonb not null default '{}'::jsonb,
  generated_version text not null default 'puntr-universe-1',
  is_fictional boolean not null default true check (is_fictional),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists fantasy_players_catalog_idx
  on public.fantasy_players(sport, position, is_active, overall_rating desc);
create index if not exists fantasy_players_club_idx on public.fantasy_players(club_id);

create table if not exists public.fantasy_competitions (
  id uuid primary key default gen_random_uuid(),
  sport text not null check (sport in ('soccer','rugby','basketball')),
  slug text not null unique,
  name text not null,
  season_label text not null,
  format text not null default 'round_robin' check (format in ('round_robin','cup','season')),
  status text not null default 'active' check (status in ('draft','active','completed','archived')),
  is_fictional boolean not null default true check (is_fictional),
  created_at timestamptz not null default now()
);

create table if not exists public.fantasy_competition_clubs (
  competition_id uuid not null references public.fantasy_competitions(id) on delete cascade,
  club_id uuid not null references public.fantasy_clubs(id) on delete restrict,
  primary key (competition_id, club_id)
);

create table if not exists public.fantasy_fixtures (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.fantasy_competitions(id) on delete cascade,
  round_number smallint not null,
  home_club_id uuid not null references public.fantasy_clubs(id) on delete restrict,
  away_club_id uuid not null references public.fantasy_clubs(id) on delete restrict,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','simulating','completed','cancelled')),
  simulation_seed text not null,
  home_score smallint,
  away_score smallint,
  simulation_version text,
  simulated_at timestamptz,
  created_at timestamptz not null default now(),
  check (home_club_id <> away_club_id),
  unique (competition_id, round_number, home_club_id, away_club_id)
);
create index if not exists fantasy_fixtures_schedule_idx
  on public.fantasy_fixtures(competition_id, scheduled_at, status);

create table if not exists public.fantasy_fixture_events (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.fantasy_fixtures(id) on delete cascade,
  sequence_number integer not null,
  event_minute smallint not null,
  event_type text not null,
  club_id uuid references public.fantasy_clubs(id) on delete restrict,
  player_id uuid references public.fantasy_players(id) on delete restrict,
  secondary_player_id uuid references public.fantasy_players(id) on delete restrict,
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (fixture_id, sequence_number)
);

create table if not exists public.fantasy_player_match_stats (
  fixture_id uuid not null references public.fantasy_fixtures(id) on delete cascade,
  player_id uuid not null references public.fantasy_players(id) on delete restrict,
  club_id uuid not null references public.fantasy_clubs(id) on delete restrict,
  stats jsonb not null default '{}'::jsonb,
  fantasy_points numeric(8,2) not null default 0,
  scoring_version text not null,
  created_at timestamptz not null default now(),
  primary key (fixture_id, player_id)
);

do $migration$
declare
  v_sport text;
  v_slug text;
  v_name text;
  v_code text;
  v_region text;
  v_primary text;
  v_secondary text;
  v_competition uuid;
  v_club_ids uuid[];
  v_club uuid;
  v_first text[] := array['Ari','Kairo','Mika','Tariq','Zane','Luca','Nia','Sora','Amari','Tebo','Kian','Lerato','Neo','Rafi','Imani','Dara','Milo','Ayo','Sami','Kea','Noah','Zuri','Elio','Tumi','Rene','Juno','Kofi','Aya','Ruan','Nala'];
  v_last text[] := array['Vale','Dlamini','Mokoena','Reed','Ndlovu','Kade','Maseko','Hart','Mahlangu','Santos','Okoro','Naidoo','Moyo','Khumalo','Pillay','Biko','Mabena','Mills','Adebayo','Jordaan','Mthembu','Kerr','Nkosi','Meyer','Mahlase','Cole','Dube','Mase','Botha','Sithole'];
  v_positions text[];
  v_player_count integer;
  v_i integer;
  v_rating integer;
  v_salary integer;
  v_hash bigint;
begin
  -- Six original clubs per sport. Names are fictional and are not mapped to real teams.
  for v_sport, v_slug, v_name, v_code, v_region, v_primary, v_secondary in
    select * from (values
      ('soccer','soccer-ember-athletic','Ember Athletic','EMB','Cape Meridian','#E45B3B','#171717'),
      ('soccer','soccer-northstar-fc','Northstar FC','NSF','North Reach','#4F78D1','#F2F4F8'),
      ('soccer','soccer-verdant-union','Verdant Union','VRD','Green Valley','#23865A','#D5EAD9'),
      ('soccer','soccer-sable-city','Sable City','SBC','Sable Coast','#5B536E','#E2CFA6'),
      ('soccer','soccer-solaris-rangers','Solaris Rangers','SOL','Solaris Bay','#D9A62E','#202B45'),
      ('soccer','soccer-atlas-rovers','Atlas Rovers','ATL','Atlas Ridge','#477E91','#F1E8D8'),
      ('rugby','rugby-ironclad-rfc','Ironclad RFC','IRN','Iron Coast','#56616F','#D7DDE3'),
      ('rugby','rugby-redwood-rfc','Redwood RFC','RED','Redwood Vale','#A63E3E','#F0E1D6'),
      ('rugby','rugby-stormforge','Stormforge','STF','Storm Reach','#3E6DA8','#D5E3F4'),
      ('rugby','rugby-goldcrest','Goldcrest RFC','GLD','Goldcrest Plains','#C69A36','#272727'),
      ('rugby','rugby-tidal-rfc','Tidal RFC','TID','Tidal Point','#267B87','#D6F0ED'),
      ('rugby','rugby-highland-xv','Highland XV','HIX','Highland March','#56714D','#E8E0CE'),
      ('basketball','basketball-neon-comets','Neon Comets','NCO','Neon District','#A54FE0','#1A1230'),
      ('basketball','basketball-cobalt-foxes','Cobalt Foxes','CBF','Cobalt Quarter','#3765C8','#E7EDFA'),
      ('basketball','basketball-sunset-crew','Sunset Crew','SUN','Sunset Strip','#E56F46','#281C2B'),
      ('basketball','basketball-aurora-five','Aurora Five','AUR','Aurora Heights','#4C9B88','#E1F1EA'),
      ('basketball','basketball-royal-orbit','Royal Orbit','ORB','Orbit City','#6D5CA7','#E8DFF7'),
      ('basketball','basketball-dune-giants','Dune Giants','DUN','Dune Frontier','#B58A4D','#2F2922')
    ) as clubs(sport,slug,name,code,region,primary_color,secondary_color)
  loop
    insert into public.fantasy_clubs(sport,slug,name,short_code,home_region,primary_color,secondary_color)
    values(v_sport,v_slug,v_name,v_code,v_region,v_primary,v_secondary)
    on conflict (slug) do nothing;
  end loop;

  for v_sport, v_slug, v_name in
    select * from (values
      ('soccer','puntr-premier-circuit','Puntr Premier Circuit'),
      ('rugby','puntr-rugby-championship','Puntr Rugby Championship'),
      ('basketball','puntr-hoops-league','Puntr Hoops League')
    ) as comps(sport,slug,name)
  loop
    insert into public.fantasy_competitions(sport,slug,name,season_label)
    values(v_sport,v_slug,v_name,'Season 01')
    on conflict (slug) do nothing;
  end loop;

  for v_sport in select unnest(array['soccer','rugby','basketball']) loop
    select id into v_competition from public.fantasy_competitions
      where sport=v_sport and status='active' order by slug limit 1;
    select array_agg(id order by slug) into v_club_ids from public.fantasy_clubs where sport=v_sport;

    foreach v_club in array v_club_ids loop
      insert into public.fantasy_competition_clubs(competition_id,club_id)
      values(v_competition,v_club) on conflict do nothing;

      if v_sport='soccer' then
        v_positions := array['GK','GK','DEF','DEF','DEF','DEF','MID','MID','MID','MID','MID','FWD','FWD','FWD','FWD','MID','DEF','GK'];
      elsif v_sport='rugby' then
        v_positions := array['PROP','HOOKER','PROP','LOCK','LOCK','FLANKER','FLANKER','EIGHT','SCRUMHALF','FLYHALF','CENTRE','CENTRE','WING','WING','FULLBACK','PROP','LOCK','FLANKER','WING','CENTRE','HOOKER','EIGHT','FULLBACK'];
      else
        v_positions := array['PG','SG','G','SF','PF','F','C','C','UTIL','UTIL','PG','SG','SF','PF','C'];
      end if;

      v_player_count := cardinality(v_positions);
      for v_i in 1..v_player_count loop
        v_hash := abs(hashtext(v_club::text || ':' || v_sport || ':' || v_i::text)::bigint);
        v_rating := 58 + (v_hash % 36)::integer;
        v_salary := 40 + v_rating * 7;
        insert into public.fantasy_players(sport,club_id,slug,display_name,position,overall_rating,salary,attributes)
        select v_sport,v_club,
          v_sport || '-' || v_club::text || '-' || v_i::text,
          v_first[((v_i + (v_hash % 30)) % cardinality(v_first)) + 1] || ' ' ||
          v_last[((v_i * 3 + (v_hash % 30)) % cardinality(v_last)) + 1] || ' ' || lpad(v_i::text,2,'0'),
          v_positions[v_i],v_rating,v_salary,
          jsonb_build_object(
            'pace', 45 + (v_hash % 51),
            'skill', 45 + ((v_hash / 7) % 51),
            'power', 45 + ((v_hash / 13) % 51),
            'vision', 45 + ((v_hash / 19) % 51),
            'stamina', 45 + ((v_hash / 23) % 51)
          )
        on conflict (slug) do nothing;
      end loop;
    end loop;

    -- A deterministic five-round round robin: all 15 club pairs appear exactly once.
    with pairs as (
      select a.id as home_id, b.id as away_id,
        row_number() over(order by a.slug,b.slug)::integer as pair_number
      from public.fantasy_clubs a
      join public.fantasy_clubs b on a.sport=b.sport and a.slug < b.slug
      where a.sport=v_sport
    )
    insert into public.fantasy_fixtures(competition_id,round_number,home_club_id,away_club_id,scheduled_at,simulation_seed)
    select v_competition,
      ((pair_number - 1) % 5 + 1)::smallint,
      home_id, away_id,
      now() + ((((pair_number - 1) % 5 + 1) * 2 + pair_number)::text || ' days')::interval,
      md5(v_competition::text || ':' || pair_number::text || ':' || home_id::text || ':' || away_id::text)
    from pairs
    on conflict do nothing;
  end loop;
end;
$migration$;

alter table public.fantasy_clubs enable row level security;
alter table public.fantasy_players enable row level security;
alter table public.fantasy_competitions enable row level security;
alter table public.fantasy_competition_clubs enable row level security;
alter table public.fantasy_fixtures enable row level security;
alter table public.fantasy_fixture_events enable row level security;
alter table public.fantasy_player_match_stats enable row level security;

create policy fantasy_clubs_read on public.fantasy_clubs for select to authenticated using (exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_players_read on public.fantasy_players for select to authenticated using (is_active and exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_competitions_read on public.fantasy_competitions for select to authenticated using (status <> 'archived' and exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_competition_clubs_read on public.fantasy_competition_clubs for select to authenticated using (exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_fixtures_read on public.fantasy_fixtures for select to authenticated using (exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_fixture_events_read on public.fantasy_fixture_events for select to authenticated using (exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));
create policy fantasy_player_match_stats_read on public.fantasy_player_match_stats for select to authenticated using (exists (select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_18_attested,false) and not coalesce(p.is_ai_participant,false) and not coalesce(p.responsible_play_locked,false)));

revoke all on public.fantasy_clubs, public.fantasy_players, public.fantasy_competitions,
  public.fantasy_competition_clubs, public.fantasy_fixtures,
  public.fantasy_fixture_events, public.fantasy_player_match_stats from anon, authenticated;
grant select on public.fantasy_clubs, public.fantasy_players, public.fantasy_competitions,
  public.fantasy_competition_clubs, public.fantasy_fixtures,
  public.fantasy_fixture_events, public.fantasy_player_match_stats to authenticated;

create or replace function public.search_fantasy_players(
  p_sport text,
  p_query text default null,
  p_position text default null,
  p_limit integer default 30
)
returns table(
  id uuid, display_name text, sport text, "position" text, club_id uuid,
  club_name text, overall_rating smallint, salary integer, attributes jsonb
)
language plpgsql volatile security definer set search_path = public as $search$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (
    select 1 from public.profiles p where p.id=auth.uid()
      and coalesce(p.is_18_attested,false)
      and not coalesce(p.is_ai_participant,false)
      and not coalesce(p.responsible_play_locked,false)
  ) then raise exception 'Fantasy Arena access is unavailable for this account'; end if;
  if p_sport not in ('soccer','rugby','basketball') then raise exception 'Choose a supported sport'; end if;

  return query
  select pl.id,pl.display_name,pl.sport,pl.position,pl.club_id,c.name,pl.overall_rating,pl.salary,pl.attributes
  from public.fantasy_players pl join public.fantasy_clubs c on c.id=pl.club_id
  where pl.is_active and pl.sport=p_sport
    and (p_position is null or pl.position=p_position)
    and (nullif(trim(p_query),'') is null or pl.display_name ilike '%' || trim(p_query) || '%'
      or c.name ilike '%' || trim(p_query) || '%')
  order by pl.overall_rating desc, pl.display_name
  limit greatest(1,least(coalesce(p_limit,30),100));
end;
$search$;

revoke all on function public.search_fantasy_players(text,text,text,integer) from public,anon;
grant execute on function public.search_fantasy_players(text,text,text,integer) to authenticated;

create or replace function public.save_fantasy_league_rules(p_league uuid, p_sport text)
returns jsonb
language plpgsql security definer set search_path = public as $rules$
declare
  v_profile public.profiles;
  v_league public.leagues;
  v_draft public.fantasy_drafts;
  v_rules jsonb;
  v_version text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null or not coalesce(v_profile.is_18_attested, false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(v_profile.is_ai_participant, false) then raise exception 'AI profiles cannot configure rules'; end if;
  if coalesce(v_profile.responsible_play_locked, false) then raise exception 'Your account is on a break'; end if;
  select * into v_league from public.leagues where id=p_league and owner_id=auth.uid() and archived_at is null;
  if v_league.id is null then raise exception 'Only the Mini-League captain can configure rules'; end if;
  if v_league.starts_at <= now() then raise exception 'League rules are frozen once the season starts'; end if;
  select * into v_draft from public.fantasy_drafts where league_id=p_league and status='setup';
  if v_draft.id is null then raise exception 'Complete draft setup before configuring rules'; end if;
  if p_sport is distinct from v_draft.sport then raise exception 'Rules sport must match the draft sport'; end if;
  if exists(select 1 from public.fantasy_league_rules where league_id=p_league and locked_at is not null) then raise exception 'League rules are locked'; end if;

  if p_sport='soccer' then
    v_version := 'soccer-2026.1';
    v_rules := jsonb_build_object('roster_size',15,'starters',11,'bench',4,'max_per_club',3,'captain_multiplier',2,'vice_captain',true,'free_transfers_per_gameweek',1,'transfer_bank_limit',2,'scoring_status','simulation_pending');
  elsif p_sport='rugby' then
    v_version := 'rugby-2026.1';
    v_rules := jsonb_build_object('roster_size',23,'starters',15,'bench',8,'scoring_status','simulation_pending','positions_status','simulation_pending');
  elsif p_sport='basketball' then
    v_version := 'basketball-2026.1';
    v_rules := jsonb_build_object('roster_size',13,'active',10,'bench',3,'positions',jsonb_build_array('PG','SG','G','SF','PF','F','C','C','UTIL','UTIL'),'scoring_status','simulation_pending');
  else
    raise exception 'Choose a supported sport';
  end if;

  insert into public.fantasy_league_rules(league_id,draft_id,sport,rules_version,rules,locked_at,created_by,updated_at)
  values(p_league,v_draft.id,p_sport,v_version,v_rules,null,auth.uid(),now())
  on conflict(league_id) do update set draft_id=excluded.draft_id,sport=excluded.sport,rules_version=excluded.rules_version,rules=excluded.rules,updated_at=now();
  return jsonb_build_object('version',v_version,'rules',v_rules,'locked',false);
end;
$rules$;

-- Rules are powered by Puntr's own simulation engine, not a third-party match feed.
update public.fantasy_league_rules
set rules = jsonb_set(rules,'{scoring_status}','"simulation_pending"'::jsonb,true)
where rules ? 'scoring_status';

comment on table public.fantasy_players is
  'Original fictional Puntr athletes. Attributes and ratings are generated by a versioned internal universe seed.';
comment on table public.fantasy_fixtures is
  'Fictional Puntr competition fixtures. Outcomes are generated internally and are not representations of real sporting events.';
