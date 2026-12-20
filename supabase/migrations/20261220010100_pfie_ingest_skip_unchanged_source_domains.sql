-- Reduce write amplification on Nano compute: the PFIE ingest rewrote
-- team_results.source_domains on every run even when the merged list was unchanged
-- (about 139k updates on about 9.4k rows). Only write when the merged publisher list differs.
-- Behaviour, return value and the audit evidence are unchanged.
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
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and tr.source_domains is distinct from (
          select array_agg(distinct d.domain order by d.domain)
          from unnest(coalesce(tr.source_domains,array[]::text[]) || v_row.source_domains) d(domain)
        );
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
$function$;
