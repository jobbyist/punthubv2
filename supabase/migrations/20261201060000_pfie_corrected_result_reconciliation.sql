-- PFIE: preserve score-correction history, reconcile corrected standings, and expose unverified history backlog.
alter table public.team_results add column if not exists updated_at timestamptz;
update public.team_results set updated_at=created_at where updated_at is null;
alter table public.team_results alter column updated_at set default now();
alter table public.team_results alter column updated_at set not null;
CREATE OR REPLACE FUNCTION public.insert_team_results(p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_n integer;
begin
  insert into public.team_results (
    competition_key, competition, match_date, home, away, home_score, away_score, source_domains, updated_at
  )
  select r->>'competitionKey', r->>'competition', (r->>'matchDate')::date,
    r->>'home', r->>'away', (r->>'homeScore')::smallint, (r->>'awayScore')::smallint,
    array(select jsonb_array_elements_text(coalesce(r->'sourceDomains', '[]'::jsonb))), now()
  from jsonb_array_elements(p_rows) r
  on conflict (competition_key, match_date, lower(home), lower(away))
  do update set
    home_score = excluded.home_score,
    away_score = excluded.away_score,
    source_domains = excluded.source_domains,
    updated_at = case when public.team_results.home_score is distinct from excluded.home_score or public.team_results.away_score is distinct from excluded.away_score then now() else public.team_results.updated_at end
  where public.team_results.home_score is distinct from excluded.home_score
     or public.team_results.away_score is distinct from excluded.away_score
     or public.team_results.source_domains is distinct from excluded.source_domains;
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ingest_verified_pfie_observations_to_team_results(p_competition_key text, p_match_date date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_row record;
  v_count integer := 0;
  v_fixture_ids uuid[] := array[]::uuid[];
  v_evidence jsonb := '[]'::jsonb;
  v_corrected_count integer := 0;
  v_score_corrected boolean := false;
begin
  if p_competition_key not in ('psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc') then
    raise exception 'competition_outside_pfie_launch_scope';
  end if;

  for v_row in
    select
      f.id as fixture_id,
      f.competition,
      (f.kickoff_at at time zone 'Africa/Johannesburg')::date as match_date,
      f.home,f.away,f.home_score,f.away_score,
      array_agg(distinct o.domain order by o.domain) as source_domains,
      count(distinct private.pfie_publisher_key(o.domain))::integer as publisher_count,
      max(o.created_at) as verified_at
    from public.fixtures f
    join public.pfie_observations o
      on o.competition=p_competition_key
      and o.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
      and private.pfie_team_match_key(o.home)=private.pfie_team_match_key(f.home)
      and private.pfie_team_match_key(o.away)=private.pfie_team_match_key(f.away)
      and o.home_score=f.home_score
      and o.away_score=f.away_score
      and o.status='finished'
      and o.accepted=true
      and o.domain is not null
    where lower(f.competition)=lower(case p_competition_key
      when 'psl' then 'Betway Premiership'
      when 'epl' then 'Premier League'
      when 'championship' then 'EFL Championship'
      when 'laliga' then 'La Liga'
      when 'ucl' then 'UEFA Champions League'
      when 'uecl' then 'UEFA Conference League'
      when 'bundesliga' then 'Bundesliga'
      when 'seriea' then 'Serie A'
      when 'ligue1' then 'Ligue 1'
      when 'caf-cc' then 'CAF Confederation Cup'
    end)
      and f.status='finished'
      and f.home_score is not null and f.away_score is not null
      and (p_match_date is null or (f.kickoff_at at time zone 'Africa/Johannesburg')::date=p_match_date)
    group by f.id
    having count(distinct private.pfie_publisher_key(o.domain))>=2
    order by f.kickoff_at
  loop
    v_score_corrected := false;
    if exists (
      select 1 from public.team_results tr
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and (tr.home_score is distinct from v_row.home_score or tr.away_score is distinct from v_row.away_score)
    ) then
      update public.team_results tr
      set home_score=v_row.home_score, away_score=v_row.away_score, updated_at=v_row.verified_at
      where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and v_row.verified_at > coalesce(tr.updated_at,tr.created_at);
      if not found then continue; end if;
      v_score_corrected := true;
      v_corrected_count := v_corrected_count+1;
    end if;

    if exists (
      select 1 from public.team_results tr
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
    ) then
      update public.team_results tr
      set source_domains=(
        select array_agg(distinct d.domain order by d.domain)
        from unnest(coalesce(tr.source_domains,array[]::text[]) || v_row.source_domains) d(domain)
      )
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away);
    else
      insert into public.team_results(competition_key,competition,match_date,home,away,home_score,away_score,source_domains,updated_at)
      values(p_competition_key,v_row.competition,v_row.match_date,v_row.home,v_row.away,
        v_row.home_score,v_row.away_score,v_row.source_domains,v_row.verified_at);
    end if;

    v_count := v_count+1;
    v_fixture_ids := array_append(v_fixture_ids,v_row.fixture_id);
    v_evidence := v_evidence || jsonb_build_array(jsonb_build_object(
      'fixture_id',v_row.fixture_id,'match_date',v_row.match_date,
      'home',v_row.home,'away',v_row.away,'score',v_row.home_score||'-'||v_row.away_score,
      'domains',v_row.source_domains,'publisher_count',v_row.publisher_count,'verified_at',v_row.verified_at,'score_corrected',v_score_corrected
    ));
  end loop;

  if v_count>0 then
    insert into public.admin_actions(admin_id,action,target,detail)
    values(null,'pfie_verified_observation_history_ingestion','team_results:'||p_competition_key,
      jsonb_build_object('actor_type','system','reason','Promote accepted two-publisher PFIE result observations into canonical history',
        'competition_key',p_competition_key,'match_date',p_match_date,'rows_ingested_or_reconciled',v_count,
        'fixture_ids',v_fixture_ids,'evidence',v_evidence,'publisher_threshold',2,'score_corrections',v_corrected_count));
  end if;

  return v_count;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.pfie_unreconciled_finished_fixtures(p_lookback_days integer DEFAULT 42, p_limit integer DEFAULT 6)
 RETURNS TABLE(fixture_id uuid, competition_key text, competition text, home text, away text, kickoff_at timestamp with time zone, home_score integer, away_score integer, accepted_publishers integer, attempts integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
  with scoped as (
    select
      f.id,
      case f.competition
        when 'Betway Premiership' then 'psl'
        when 'Premier League' then 'epl'
        when 'EFL Championship' then 'championship'
        when 'La Liga' then 'laliga'
        when 'UEFA Champions League' then 'ucl'
        when 'UEFA Conference League' then 'uecl'
        when 'Bundesliga' then 'bundesliga'
        when 'Serie A' then 'seriea'
        when 'Ligue 1' then 'ligue1'
        when 'CAF Confederation Cup' then 'caf-cc'
        else null
      end as key,
      f.competition,
      f.home,
      f.away,
      f.kickoff_at,
      f.home_score,
      f.away_score
    from public.fixtures f
    where f.provider = 'pfie'
      and f.status = 'finished'
      and f.home_score is not null
      and f.away_score is not null
      and f.kickoff_at >= now() - make_interval(days => greatest(1, least(coalesce(p_lookback_days, 42), 90)))
  ),
  candidates as (
    select
      s.*,
      coalesce(e.accepted_publishers, 0)::integer as accepted_publishers,
      coalesce(a.attempts, 0)::integer as attempts,
      a.last_attempt_at
    from scoped s
    left join public.pfie_history_recovery_attempts a on a.fixture_id = s.id
    left join lateral (
      select count(distinct private.pfie_publisher_key(o.domain))::integer as accepted_publishers
      from public.pfie_observations o
      where o.competition = s.key
        and o.match_date = (s.kickoff_at at time zone 'Africa/Johannesburg')::date
        and private.pfie_team_match_key(o.home) = private.pfie_team_match_key(s.home)
        and private.pfie_team_match_key(o.away) = private.pfie_team_match_key(s.away)
        and o.status = 'finished'
        and o.accepted = true
        and o.home_score = s.home_score
        and o.away_score = s.away_score
    ) e on true
    where s.key is not null
      and not exists (
        select 1 from public.team_results tr
        where tr.competition_key=s.key
          and tr.match_date=(s.kickoff_at at time zone 'Africa/Johannesburg')::date
          and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(s.home)
          and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(s.away)
          and tr.home_score=s.home_score and tr.away_score=s.away_score
          and (select count(distinct private.pfie_publisher_key(d.domain))
            from unnest(coalesce(tr.source_domains,array[]::text[])) d(domain)
            where d.domain is not null)>=2
      )
      and (
        a.last_attempt_at is null
        or a.last_attempt_at < now() - case coalesce(a.attempts, 0)
          when 1 then interval '6 hours'
          when 2 then interval '24 hours'
          else interval '72 hours'
        end
      )
  )
  select
    c.id,
    c.key,
    c.competition,
    c.home,
    c.away,
    c.kickoff_at,
    c.home_score,
    c.away_score,
    c.accepted_publishers,
    c.attempts
  from candidates c
  -- Candidates are already filtered to missing two-publisher canonical history above.
  -- Keep rows with two accepted observations so the recovery job can ingest saved evidence
  -- without paying for another provider search.
  order by c.accepted_publishers desc, c.kickoff_at asc
  limit greatest(1, least(coalesce(p_limit, 6), 12));
$function$
;
create or replace function public.reconcile_verified_standings_score_corrections(p_competition_key text)
returns integer language plpgsql security definer
set search_path=public,private,pg_temp as $function$
declare
 v_season text; v_competition text; v_snapshot_at timestamptz; v_row record;
 v_old_home_points integer; v_old_away_points integer; v_new_home_points integer; v_new_away_points integer;
 v_now timestamptz:=now(); v_applied integer:=0; v_fixture_ids uuid[]:=array[]::uuid[]; v_evidence jsonb:='[]'::jsonb;
begin
 if p_competition_key not in ('psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc') then raise exception 'competition_outside_pfie_launch_scope'; end if;
 select season,competition,min(synced_at) into v_season,v_competition,v_snapshot_at
 from public.league_standings where competition_key=p_competition_key
 group by season,competition order by min(synced_at) desc limit 1;
 if v_snapshot_at is null then return 0; end if;
 for v_row in
  select sa.fixture_id,sa.applied_home_score,sa.applied_away_score,f.home,f.away,f.home_score,f.away_score,
   (f.kickoff_at at time zone 'Africa/Johannesburg')::date as match_date,
   (select s.team from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home) limit 1) as home_team,
   (select s.team from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away) limit 1) as away_team,
   evidence.source_domains,evidence.verified_at
  from public.standings_applied sa join public.fixtures f on f.id=sa.fixture_id
  join lateral (
   select array_agg(distinct o.domain order by o.domain) source_domains,max(o.created_at) verified_at
   from public.pfie_observations o
   where o.competition=p_competition_key and o.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
    and private.pfie_team_match_key(o.home)=private.pfie_team_match_key(f.home)
    and private.pfie_team_match_key(o.away)=private.pfie_team_match_key(f.away)
    and o.home_score=f.home_score and o.away_score=f.away_score and o.status='finished' and o.accepted=true and o.domain is not null
   having count(distinct private.pfie_publisher_key(o.domain))>=2
  ) evidence on evidence.verified_at is not null
  where sa.competition_key=p_competition_key and sa.season=v_season and sa.needs_refresh=true
   and sa.applied_home_score is not null and sa.applied_away_score is not null
   and f.status='finished' and f.home_score is not null and f.away_score is not null
   and (f.home_score is distinct from sa.applied_home_score or f.away_score is distinct from sa.applied_away_score)
   and evidence.verified_at>greatest(coalesce(sa.applied_at,v_snapshot_at),v_snapshot_at)
   and exists(select 1 from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home))
   and exists(select 1 from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away))
  order by f.kickoff_at for update of sa
 loop
  if exists(select 1 from public.team_results tr where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
    and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
    and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)) then
   update public.team_results tr set home_score=v_row.home_score,away_score=v_row.away_score,
    source_domains=(select array_agg(distinct d.domain order by d.domain) from unnest(coalesce(tr.source_domains,array[]::text[])||v_row.source_domains) d(domain)),
    updated_at=case when tr.home_score is distinct from v_row.home_score or tr.away_score is distinct from v_row.away_score then v_row.verified_at else greatest(coalesce(tr.updated_at,tr.created_at),v_row.verified_at) end
   where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
    and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
    and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
    and ((tr.home_score=v_row.home_score and tr.away_score=v_row.away_score) or v_row.verified_at>coalesce(tr.updated_at,tr.created_at));
  else
   insert into public.team_results(competition_key,competition,match_date,home,away,home_score,away_score,source_domains,updated_at)
   values(p_competition_key,v_competition,v_row.match_date,v_row.home,v_row.away,v_row.home_score,v_row.away_score,v_row.source_domains,v_row.verified_at);
  end if;
  if not exists(select 1 from public.team_results tr where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
   and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
   and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
   and tr.home_score=v_row.home_score and tr.away_score=v_row.away_score
   and (select count(distinct private.pfie_publisher_key(d.domain)) from unnest(coalesce(tr.source_domains,array[]::text[])) d(domain) where d.domain is not null)>=2) then continue; end if;
  v_old_home_points:=case when v_row.applied_home_score>v_row.applied_away_score then 3 when v_row.applied_home_score=v_row.applied_away_score then 1 else 0 end;
  v_old_away_points:=case when v_row.applied_away_score>v_row.applied_home_score then 3 when v_row.applied_away_score=v_row.applied_home_score then 1 else 0 end;
  v_new_home_points:=case when v_row.home_score>v_row.away_score then 3 when v_row.home_score=v_row.away_score then 1 else 0 end;
  v_new_away_points:=case when v_row.away_score>v_row.home_score then 3 when v_row.away_score=v_row.home_score then 1 else 0 end;
  update public.league_standings set
   won=won+((v_new_home_points=3)::int-(v_old_home_points=3)::int),drawn=drawn+((v_new_home_points=1)::int-(v_old_home_points=1)::int),lost=lost+((v_new_home_points=0)::int-(v_old_home_points=0)::int),
   goals_for=goals_for+(v_row.home_score-v_row.applied_home_score),goals_against=goals_against+(v_row.away_score-v_row.applied_away_score),
   points=points+(v_new_home_points-v_old_home_points),updated_at=v_now
  where competition_key=p_competition_key and season=v_season and team=v_row.home_team;
  update public.league_standings set
   won=won+((v_new_away_points=3)::int-(v_old_away_points=3)::int),drawn=drawn+((v_new_away_points=1)::int-(v_old_away_points=1)::int),lost=lost+((v_new_away_points=0)::int-(v_old_away_points=0)::int),
   goals_for=goals_for+(v_row.away_score-v_row.applied_away_score),goals_against=goals_against+(v_row.home_score-v_row.applied_home_score),
   points=points+(v_new_away_points-v_old_away_points),updated_at=v_now
  where competition_key=p_competition_key and season=v_season and team=v_row.away_team;
  update public.standings_applied set home_team=v_row.home_team,away_team=v_row.away_team,applied_home_score=v_row.home_score,applied_away_score=v_row.away_score,needs_refresh=false,applied_at=v_now where fixture_id=v_row.fixture_id;
  v_applied:=v_applied+1; v_fixture_ids:=array_append(v_fixture_ids,v_row.fixture_id);
  v_evidence:=v_evidence||jsonb_build_array(jsonb_build_object('fixture_id',v_row.fixture_id,'home',v_row.home,'away',v_row.away,'previous_score',v_row.applied_home_score||'-'||v_row.applied_away_score,'corrected_score',v_row.home_score||'-'||v_row.away_score,'domains',v_row.source_domains,'verified_at',v_row.verified_at));
 end loop;
 if v_applied>0 then
  update public.league_standings set synced_at=v_now,updated_at=v_now where competition_key=p_competition_key and season=v_season;
  update public.league_standings s set position=r.pos from (
   select team,group_name,row_number() over(partition by group_name order by points desc,goals_for-goals_against desc,goals_for desc,team)::smallint pos
   from public.league_standings where competition_key=p_competition_key and season=v_season
  ) r where s.competition_key=p_competition_key and s.season=v_season and s.team=r.team and s.group_name=r.group_name and s.position<>r.pos;
  insert into public.admin_actions(admin_id,action,target,detail) values(null,'pfie_verified_standings_score_correction','standings:'||p_competition_key,
   jsonb_build_object('actor_type','system','reason','Apply corrected finished score only after fresh two-publisher PFIE verification','competition_key',p_competition_key,'season',v_season,'snapshot_before',v_snapshot_at,'corrected_at',v_now,'fixture_ids',v_fixture_ids,'evidence',v_evidence,'publisher_threshold',2,'rows_corrected',v_applied));
 end if;
 return v_applied;
end;
$function$;
revoke all on function public.reconcile_verified_standings_score_corrections(text) from public,anon,authenticated;
grant execute on function public.reconcile_verified_standings_score_corrections(text) to service_role;

revoke all on function public.insert_team_results(jsonb) from public, anon, authenticated;
grant execute on function public.insert_team_results(jsonb) to service_role;
revoke all on function public.ingest_verified_pfie_observations_to_team_results(text, date) from public, anon, authenticated;
grant execute on function public.ingest_verified_pfie_observations_to_team_results(text, date) to service_role;
revoke all on function public.pfie_unreconciled_finished_fixtures(integer, integer) from public, anon, authenticated;
grant execute on function public.pfie_unreconciled_finished_fixtures(integer, integer) to service_role;
