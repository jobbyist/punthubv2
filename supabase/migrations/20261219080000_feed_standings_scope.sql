-- Feed standings (19 Dec 2026, owner: fix the standings so they stay up to date).
-- League tables now also refresh from ESPN's free feed, checked against Puntr's verified results
-- (src/lib/pfie/standings-feed.ts). Eight tables beyond the launch ten refresh from the feed only, so
-- replace_standings accepts them too. Nothing else in the function changes; grants are kept by
-- create or replace on the same signature.
CREATE OR REPLACE FUNCTION public.replace_standings(p_key text, p_competition text, p_season text, p_rows jsonb, p_source_domain text, p_source_url text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_n integer;
begin
  if p_key not in (
    'psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc',
    'uel','eredivisie','primeira','saudi-pro','sa-championship','scottish-prem','super-lig','belgian-pro'
  ) then
    raise exception 'competition is outside the PFIE standings scope';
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
