-- Reconcile finished results that arrived after a standings snapshot, using accepted two-publisher PFIE observations.
create or replace function public.reconcile_verified_standings_deltas(p_competition_key text)
returns integer
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_season text;
  v_competition text;
  v_snapshot_at timestamptz;
  v_pending integer;
  v_verified integer;
  v_untracked integer;
  v_applied integer := 0;
  v_row record;
  v_home_points integer;
  v_away_points integer;
  v_now timestamptz := now();
  v_fixture_ids uuid[] := array[]::uuid[];
  v_evidence jsonb := '[]'::jsonb;
begin
  if p_competition_key not in ('psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc') then
    raise exception 'competition_outside_pfie_launch_scope';
  end if;

  select season, competition, min(synced_at)
    into v_season, v_competition, v_snapshot_at
  from public.league_standings
  where competition_key=p_competition_key
  group by season, competition
  order by min(synced_at) desc
  limit 1;

  if v_snapshot_at is null then raise exception 'no_standings_snapshot'; end if;

  select count(*) into v_pending
  from public.standings_applied
  where competition_key=p_competition_key and season=v_season and needs_refresh=true;

  if v_pending=0 then return 0; end if;

  if exists (
    select 1 from public.standings_applied
    where competition_key=p_competition_key and season=v_season
      and needs_refresh=true
      and (applied_home_score is not null or applied_away_score is not null)
  ) then
    raise exception 'pending_ledger_contains_previously_applied_scores';
  end if;

  select count(*) into v_verified
  from public.standings_applied sa
  join public.fixtures f on f.id=sa.fixture_id
  join lateral (
    select max(o.created_at) as verified_at
    from public.pfie_observations o
    where o.competition=p_competition_key
      and o.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
      and private.pfie_team_match_key(o.home)=private.pfie_team_match_key(f.home)
      and private.pfie_team_match_key(o.away)=private.pfie_team_match_key(f.away)
      and o.home_score=f.home_score and o.away_score=f.away_score
      and o.accepted=true and o.domain is not null
    having count(distinct private.pfie_publisher_key(o.domain))>=2
  ) evidence on evidence.verified_at is not null
  where sa.competition_key=p_competition_key and sa.season=v_season
    and sa.needs_refresh=true
    and sa.applied_home_score is null and sa.applied_away_score is null
    and f.status='finished' and f.home_score is not null and f.away_score is not null
    and evidence.verified_at>v_snapshot_at
    and exists (
      select 1 from public.league_standings s
      where s.competition_key=p_competition_key and s.season=v_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home)
    )
    and exists (
      select 1 from public.league_standings s
      where s.competition_key=p_competition_key and s.season=v_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away)
    );

  if v_verified<>v_pending then
    raise exception 'not_all_pending_results_have_two_publisher_evidence: pending %, verified %',v_pending,v_verified;
  end if;

  select count(*) into v_untracked
  from public.fixtures f
  where lower(f.competition)=lower(v_competition)
    and f.status='finished' and f.home_score is not null and f.away_score is not null
    and f.updated_at>v_snapshot_at
    and case when extract(month from f.kickoff_at at time zone 'UTC')>=7
      then extract(year from f.kickoff_at at time zone 'UTC')::integer::text
      else (extract(year from f.kickoff_at at time zone 'UTC')::integer-1)::text end=v_season
    and not exists (select 1 from public.standings_applied sa where sa.fixture_id=f.id);

  if v_untracked>0 then raise exception 'finished_fixtures_missing_standings_ledger: %',v_untracked; end if;

  for v_row in
    select
      sa.fixture_id,f.home,f.away,f.home_score,f.away_score,
      (f.kickoff_at at time zone 'Africa/Johannesburg')::date as match_date,
      (select s.team from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.home) limit 1) as home_team,
      (select s.team from public.league_standings s where s.competition_key=p_competition_key and s.season=v_season
        and private.pfie_team_match_key(s.team)=private.pfie_team_match_key(f.away) limit 1) as away_team,
      evidence.source_domains,evidence.verified_at
    from public.standings_applied sa
    join public.fixtures f on f.id=sa.fixture_id
    join lateral (
      select
        array_agg(distinct o.domain) as source_domains,
        max(o.created_at) as verified_at
      from public.pfie_observations o
      where o.competition=p_competition_key
        and o.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
        and private.pfie_team_match_key(o.home)=private.pfie_team_match_key(f.home)
        and private.pfie_team_match_key(o.away)=private.pfie_team_match_key(f.away)
        and o.home_score=f.home_score and o.away_score=f.away_score
        and o.accepted=true and o.domain is not null
      having count(distinct private.pfie_publisher_key(o.domain))>=2
    ) evidence on evidence.verified_at is not null
    where sa.competition_key=p_competition_key and sa.season=v_season
      and sa.needs_refresh=true
      and sa.applied_home_score is null and sa.applied_away_score is null
      and f.status='finished' and f.home_score is not null and f.away_score is not null
      and evidence.verified_at>v_snapshot_at
    order by f.kickoff_at
    for update of sa
  loop
    if v_row.home_team is null or v_row.away_team is null then
      raise exception 'team_not_in_standings_table_for_fixture %',v_row.fixture_id;
    end if;

    v_home_points := case when v_row.home_score>v_row.away_score then 3 when v_row.home_score=v_row.away_score then 1 else 0 end;
    v_away_points := case when v_row.away_score>v_row.home_score then 3 when v_row.home_score=v_row.away_score then 1 else 0 end;

    update public.league_standings set
      played=played+1,won=won+(v_home_points=3)::int,drawn=drawn+(v_home_points=1)::int,lost=lost+(v_home_points=0)::int,
      goals_for=goals_for+v_row.home_score,goals_against=goals_against+v_row.away_score,points=points+v_home_points,updated_at=v_now
    where competition_key=p_competition_key and season=v_season and team=v_row.home_team;

    update public.league_standings set
      played=played+1,won=won+(v_away_points=3)::int,drawn=drawn+(v_away_points=1)::int,lost=lost+(v_away_points=0)::int,
      goals_for=goals_for+v_row.away_score,goals_against=goals_against+v_row.home_score,points=points+v_away_points,updated_at=v_now
    where competition_key=p_competition_key and season=v_season and team=v_row.away_team;

    update public.standings_applied set
      home_team=v_row.home_team,away_team=v_row.away_team,
      applied_home_score=v_row.home_score,applied_away_score=v_row.away_score,
      needs_refresh=false,applied_at=v_now
    where fixture_id=v_row.fixture_id;

    if exists (
      select 1 from public.team_results tr
      where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
    ) then
      if exists (
        select 1 from public.team_results tr
        where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
          and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
          and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
          and (tr.home_score<>v_row.home_score or tr.away_score<>v_row.away_score)
      ) then raise exception 'team_results_score_conflict_for_fixture %',v_row.fixture_id; end if;
      update public.team_results tr
      set source_domains=(
        select array_agg(distinct d.domain)
        from unnest(tr.source_domains || v_row.source_domains) d(domain)
      )
      where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away);
    else
      insert into public.team_results(competition_key,competition,match_date,home,away,home_score,away_score,source_domains)
      values(p_competition_key,v_competition,v_row.match_date,v_row.home,v_row.away,v_row.home_score,v_row.away_score,v_row.source_domains);
    end if;

    v_applied := v_applied+1;
    v_fixture_ids := array_append(v_fixture_ids,v_row.fixture_id);
    v_evidence := v_evidence || jsonb_build_array(jsonb_build_object(
      'fixture_id',v_row.fixture_id,'home',v_row.home,'away',v_row.away,
      'score',v_row.home_score||'-'||v_row.away_score,
      'domains',v_row.source_domains,'verified_at',v_row.verified_at
    ));
  end loop;

  if v_applied<>v_pending then raise exception 'reconciled_count_mismatch: pending %, applied %',v_pending,v_applied; end if;

  update public.league_standings set synced_at=v_now,updated_at=v_now
  where competition_key=p_competition_key and season=v_season;

  update public.league_standings s set position=r.pos
  from (
    select team,group_name,row_number() over(
      partition by group_name order by points desc,goals_for-goals_against desc,goals_for desc,team
    )::smallint as pos
    from public.league_standings
    where competition_key=p_competition_key and season=v_season
  ) r
  where s.competition_key=p_competition_key and s.season=v_season
    and s.team=r.team and s.group_name=r.group_name and s.position<>r.pos;

  insert into public.admin_actions(admin_id,action,target,detail)
  values (
    null,'pfie_verified_standings_reconciliation','standings:'||p_competition_key,
    jsonb_build_object('actor_type','system','reason','Phase 6 controlled reconciliation from accepted two-publisher PFIE observations',
      'competition_key',p_competition_key,'season',v_season,'snapshot_before',v_snapshot_at,
      'reconciled_at',v_now,'fixture_ids',v_fixture_ids,'evidence',v_evidence,
      'publisher_threshold',2,'rows_applied',v_applied)
  );

  return v_applied;
end;
$function$;

revoke all on function public.reconcile_verified_standings_deltas(text) from public, anon, authenticated;
grant execute on function public.reconcile_verified_standings_deltas(text) to service_role;
