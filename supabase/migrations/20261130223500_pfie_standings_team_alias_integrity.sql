-- Phase 6 standings integrity: canonical team matching and verified ledger reconciliation.
create or replace function private.pfie_team_match_key(p_name text)
returns text
language plpgsql
immutable
parallel safe
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_name text;
begin
  if p_name is null or btrim(p_name) = '' then return null; end if;
  v_name := lower(btrim(p_name));
  v_name := translate(v_name,
    'áàâäãåéèêëíìîïóòôöõúùûüçñ',
    'aaaaaaeeeeiiiiooooouuuucn');
  v_name := replace(v_name, '.', '');
  v_name := replace(v_name, '&', ' and ');
  v_name := regexp_replace(v_name, '[^a-z0-9]+', ' ', 'g');
  v_name := ' ' || v_name || ' ';
  v_name := regexp_replace(v_name, ' (fc|afc|cf|sc|ac|the|club|football) ', ' ', 'g');
  v_name := btrim(regexp_replace(v_name, '\s+', ' ', 'g'));

  return case v_name
    when 'far rabat' then 'royal armed forces'
    when 'as far rabat' then 'royal armed forces'
    when 'far de rabat' then 'royal armed forces'
    when 'as far' then 'royal armed forces'
    when 'wolves' then 'wolverhampton wanderers'
    when 'blackburn' then 'blackburn rovers'
    when 'preston' then 'preston north end'
    when 'norwich' then 'norwich city'
    when 'bolton' then 'bolton wanderers'
    when 'derby' then 'derby county'
    when 'cardiff' then 'cardiff city'
    when 'qpr' then 'queens park rangers'
    when 'west brom' then 'west bromwich albion'
    when 'man city' then 'manchester city'
    when 'man utd' then 'manchester united'
    when 'manchester utd' then 'manchester united'
    when 'man united' then 'manchester united'
    when 'spurs' then 'tottenham hotspur'
    when 'swansea' then 'swansea city'
    when 'stoke' then 'stoke city'
    when 'birmingham' then 'birmingham city'
    when 'sheffield utd' then 'sheffield united'
    when 'nottm forest' then 'nottingham forest'
    else v_name
  end;
end;
$$;

revoke all on function private.pfie_team_match_key(text) from public, anon, authenticated, service_role;
grant execute on function private.pfie_team_match_key(text) to postgres;

create or replace function public.apply_result_to_standings(p_fixture uuid)
returns text
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_f public.fixtures;
  v_key text;
  v_season text;
  v_synced timestamptz;
  v_ledger public.standings_applied;
  v_hp integer;
  v_ap integer;
  v_old_hp integer;
  v_old_ap integer;
  v_was_applied boolean := false;
  v_home_team text;
  v_away_team text;
begin
  select * into v_f from public.fixtures where id = p_fixture;
  if not found or v_f.status <> 'finished' or v_f.home_score is null or v_f.away_score is null then return 'not_final'; end if;
  v_key := case lower(v_f.competition)
    when 'betway premiership' then 'psl' when 'premier league' then 'epl'
    when 'efl championship' then 'championship' when 'la liga' then 'laliga'
    when 'uefa champions league' then 'ucl' when 'uefa conference league' then 'uecl'
    when 'bundesliga' then 'bundesliga' when 'serie a' then 'seriea'
    when 'ligue 1' then 'ligue1' when 'caf confederation cup' then 'caf-cc'
    else null end;
  if v_key is null then return 'outside_launch_scope'; end if;
  v_season := case
    when extract(month from v_f.kickoff_at at time zone 'UTC') >= 7
      then extract(year from v_f.kickoff_at at time zone 'UTC')::integer::text
    else (extract(year from v_f.kickoff_at at time zone 'UTC')::integer - 1)::text end;
  select min(synced_at) into v_synced from public.league_standings
  where competition_key=v_key and season=v_season;
  if v_synced is null then return 'no_matching_season_table'; end if;
  if v_synced < now()-interval '36 hours' then return 'stale_table_refresh_required'; end if;

  select team into v_home_team from public.league_standings
  where competition_key=v_key and season=v_season
    and private.pfie_team_match_key(team)=private.pfie_team_match_key(v_f.home)
  limit 1;
  select team into v_away_team from public.league_standings
  where competition_key=v_key and season=v_season
    and private.pfie_team_match_key(team)=private.pfie_team_match_key(v_f.away)
  limit 1;
  if v_home_team is null or v_away_team is null then return 'team_not_in_table'; end if;

  if v_f.kickoff_at <= v_synced then
    insert into public.standings_applied(
      competition_key,fixture_id,season,home_team,away_team,
      applied_home_score,applied_away_score,needs_refresh
    )
    values(v_key,p_fixture,v_season,v_home_team,v_away_team,null,null,true)
    on conflict (competition_key,fixture_id) do update set
      season=excluded.season,
      home_team=excluded.home_team,
      away_team=excluded.away_team,
      needs_refresh=true,
      applied_at=now();
    return 'in_snapshot_refresh_required_on_correction';
  end if;

  select * into v_ledger from public.standings_applied where fixture_id=p_fixture for update;
  v_was_applied := found;
  v_hp := case when v_f.home_score>v_f.away_score then 3 when v_f.home_score=v_f.away_score then 1 else 0 end;
  v_ap := case when v_f.away_score>v_f.home_score then 3 when v_f.home_score=v_f.away_score then 1 else 0 end;

  if v_was_applied then
    if v_ledger.needs_refresh or v_ledger.applied_home_score is null or v_ledger.applied_away_score is null then return 'refresh_required_legacy_ledger'; end if;
    if v_ledger.applied_home_score=v_f.home_score and v_ledger.applied_away_score=v_f.away_score then return 'already_applied'; end if;
    v_old_hp := case when v_ledger.applied_home_score>v_ledger.applied_away_score then 3 when v_ledger.applied_home_score=v_ledger.applied_away_score then 1 else 0 end;
    v_old_ap := case when v_ledger.applied_away_score>v_ledger.applied_home_score then 3 when v_ledger.applied_home_score=v_ledger.applied_away_score then 1 else 0 end;
    update public.league_standings set played=played-1,won=won-(v_old_hp=3)::int,drawn=drawn-(v_old_hp=1)::int,lost=lost-(v_old_hp=0)::int,
      goals_for=goals_for-v_ledger.applied_home_score,goals_against=goals_against-v_ledger.applied_away_score,points=points-v_old_hp
      where competition_key=v_key and season=v_season
        and private.pfie_team_match_key(team)=private.pfie_team_match_key(v_ledger.home_team);
    update public.league_standings set played=played-1,won=won-(v_old_ap=3)::int,drawn=drawn-(v_old_ap=1)::int,lost=lost-(v_old_ap=0)::int,
      goals_for=goals_for-v_ledger.applied_away_score,goals_against=goals_against-v_ledger.applied_home_score,points=points-v_old_ap
      where competition_key=v_key and season=v_season
        and private.pfie_team_match_key(team)=private.pfie_team_match_key(v_ledger.away_team);
    update public.standings_applied set season=v_season,home_team=v_home_team,away_team=v_away_team,
      applied_home_score=v_f.home_score,applied_away_score=v_f.away_score,needs_refresh=false,applied_at=now()
      where fixture_id=p_fixture;
  else
    insert into public.standings_applied(competition_key,fixture_id,season,home_team,away_team,applied_home_score,applied_away_score,needs_refresh)
    values(v_key,p_fixture,v_season,v_home_team,v_away_team,v_f.home_score,v_f.away_score,false);
  end if;

  update public.league_standings set played=played+1,won=won+(v_hp=3)::int,drawn=drawn+(v_hp=1)::int,lost=lost+(v_hp=0)::int,
    goals_for=goals_for+v_f.home_score,goals_against=goals_against+v_f.away_score,points=points+v_hp,updated_at=now()
    where competition_key=v_key and season=v_season and team=v_home_team;
  update public.league_standings set played=played+1,won=won+(v_ap=3)::int,drawn=drawn+(v_ap=1)::int,lost=lost+(v_ap=0)::int,
    goals_for=goals_for+v_f.away_score,goals_against=goals_against+v_f.home_score,points=points+v_ap,updated_at=now()
    where competition_key=v_key and season=v_season and team=v_away_team;
  update public.league_standings s set position=r.pos
  from (select team,group_name,row_number() over(partition by group_name order by points desc,goals_for-goals_against desc,goals_for desc,team)::smallint pos
        from public.league_standings where competition_key=v_key and season=v_season) r
  where s.competition_key=v_key and s.season=v_season and s.team=r.team and s.group_name=r.group_name and s.position<>r.pos;
  return case when v_was_applied then 'corrected' else 'applied' end;
end;
$function$;

create or replace function public.replace_standings(
  p_key text,
  p_competition text,
  p_season text,
  p_rows jsonb,
  p_source_domain text,
  p_source_url text
)
returns integer
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_n integer;
begin
  if p_key not in ('psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc') then
    raise exception 'competition is outside the ten-competition PFIE launch scope';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'standings snapshot must contain at least one row';
  end if;

  delete from public.league_standings where competition_key=p_key and season=p_season;
  insert into public.league_standings (
    competition_key,group_name,competition,season,team,position,played,won,drawn,
    lost,goals_for,goals_against,points,source_domain,source_url,synced_at
  )
  select
    p_key,coalesce(nullif(r->>'group',''),''),p_competition,p_season,r->>'team',
    (r->>'position')::smallint,(r->>'played')::smallint,(r->>'won')::smallint,
    (r->>'drawn')::smallint,(r->>'lost')::smallint,(r->>'goalsFor')::smallint,
    (r->>'goalsAgainst')::smallint,(r->>'points')::smallint,p_source_domain,p_source_url,now()
  from jsonb_array_elements(p_rows) r;
  get diagnostics v_n = row_count;

  update public.standings_applied a
  set needs_refresh=true
  where a.competition_key=p_key
    and (a.season=p_season or (
      a.season is null and exists (
        select 1 from public.fixtures f
        where f.id=a.fixture_id
          and case when extract(month from f.kickoff_at at time zone 'UTC')>=7
            then extract(year from f.kickoff_at at time zone 'UTC')::integer::text
            else (extract(year from f.kickoff_at at time zone 'UTC')::integer-1)::text end=p_season
      )
    ));

  update public.standings_applied a
  set season=p_season,
      home_team=(select s.team from public.league_standings s where s.competition_key=p_key and s.season=p_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home) limit 1),
      away_team=(select s.team from public.league_standings s where s.competition_key=p_key and s.season=p_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away) limit 1),
      applied_home_score=f.home_score,
      applied_away_score=f.away_score,
      needs_refresh=false,
      applied_at=now()
  from public.fixtures f
  where a.fixture_id=f.id
    and a.competition_key=p_key
    and a.needs_refresh=true
    and f.status='finished'
    and f.home_score is not null
    and f.away_score is not null
    and f.kickoff_at<=now()
    and case when extract(month from f.kickoff_at at time zone 'UTC')>=7
      then extract(year from f.kickoff_at at time zone 'UTC')::integer::text
      else (extract(year from f.kickoff_at at time zone 'UTC')::integer-1)::text end=p_season
    and exists (
      select 1 from public.league_standings s
      where s.competition_key=p_key and s.season=p_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home)
    )
    and exists (
      select 1 from public.league_standings s
      where s.competition_key=p_key and s.season=p_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away)
    )
    and exists (
      select 1
      from public.team_results tr
      cross join lateral unnest(coalesce(tr.source_domains,array[]::text[])) d(domain)
      where tr.competition_key=p_key
        and tr.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(f.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(f.away)
        and tr.home_score=f.home_score
        and tr.away_score=f.away_score
      group by tr.id
      having count(distinct private.pfie_publisher_key(d.domain))>=2
    );

  return v_n;
end;
$function$;

do $$
begin
  if private.pfie_team_match_key('FAR Rabat') <> private.pfie_team_match_key('Royal Armed Forces')
     or private.pfie_team_match_key('AS FAR Rabat') <> private.pfie_team_match_key('Royal Armed Forces')
     or private.pfie_team_match_key('Réal Bamako') <> private.pfie_team_match_key('Real Bamako')
     or private.pfie_team_match_key('Wolves') <> private.pfie_team_match_key('Wolverhampton Wanderers')
     or private.pfie_team_match_key('Blackburn') <> private.pfie_team_match_key('Blackburn Rovers') then
    raise exception 'pfie_team_identity_regression';
  end if;
end;
$$;
