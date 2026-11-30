-- Phase 5: isolate behavioural training, synthetic QA and forecast evaluation.
-- Canonical publisher identity mirrors src/lib/pfie/publisher-identity.ts.
create or replace function private.pfie_publisher_key(p_value text)
returns text
language plpgsql
immutable
parallel safe
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_host text;
  v_labels text[];
  v_count integer;
  v_suffix text;
  v_root record;
begin
  if p_value is null or btrim(p_value) = '' then
    return null;
  end if;

  v_host := lower(btrim(p_value));
  v_host := regexp_replace(v_host, '^https?://', '');
  v_host := split_part(v_host, '/', 1);
  v_host := split_part(v_host, '?', 1);
  v_host := split_part(v_host, ':', 1);
  v_host := regexp_replace(v_host, '^www\.', '');
  v_host := regexp_replace(v_host, '\.$', '');

  if v_host = '' then
    return null;
  end if;

  for v_root in
    select * from (values
      ('bbc','bbc.com'), ('bbc','bbc.co.uk'),
      ('efl','efl.com'), ('dfb','dfb.de'),
      ('bundesliga','bundesliga.com'),
      ('espn','espn.com'), ('espn','espn.co.uk'),
      ('sky','sky.com'), ('sky','skysports.com'),
      ('supersport','supersport.com'), ('goal','goal.com'),
      ('uefa','uefa.com'), ('fifa','fifa.com'),
      ('premier-league','premierleague.com'),
      ('soccerway','soccerway.com'), ('transfermarkt','transfermarkt.com'),
      ('worldfootball','worldfootball.net'), ('tactix','tactix.football'),
      ('football-edge-lab','footballedgelab.com'), ('caf','cafonline.com'),
      ('psl','psl.co.za'), ('reuters','reuters.com'), ('ap','apnews.com')
    ) as roots(publisher, root_domain)
  loop
    if v_host = v_root.root_domain or v_host like '%.' || v_root.root_domain then
      return v_root.publisher;
    end if;
  end loop;

  v_labels := string_to_array(v_host, '.');
  v_count := cardinality(v_labels);
  if v_count <= 2 then
    return v_host;
  end if;

  v_suffix := v_labels[v_count - 1] || '.' || v_labels[v_count];
  if v_suffix = any(array[
    'co.uk','org.uk','ac.uk','gov.uk',
    'com.au','net.au','org.au',
    'co.za','org.za','net.za',
    'com.ng','org.ng','com.gh','com.ke',
    'com.br','com.mx','com.tr','com.ar',
    'co.in','firm.in','net.in','org.in',
    'com.sg','com.my','com.ph','com.hk',
    'com.tw','co.jp','co.kr','com.cn',
    'com.eg','org.eg','com.sa'
  ]) then
    return v_labels[v_count - 2] || '.' || v_suffix;
  end if;
  return v_suffix;
end;
$$;

revoke all on function private.pfie_publisher_key(text) from public, anon, authenticated, service_role;
grant execute on function private.pfie_publisher_key(text) to postgres;

create or replace function private.admin_approve_pfie_learning_example(
  p_example_id uuid,
  p_admin_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_example public.pfie_learning_examples%rowtype;
  v_home text;
  v_away text;
  v_kickoff timestamptz;
  v_competition_key text;
  v_match_date date;
  v_home_score integer;
  v_away_score integer;
  v_publishers text[];
begin
  if not exists (
    select 1 from public.profiles
    where id = p_admin_id and role = 'admin'
  ) then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  select * into v_example
  from public.pfie_learning_examples
  where id = p_example_id
    and task_type = 'forecast_evaluation'
    and source_kind = 'synthetic_research'
    and training_status = 'quarantined'
    and label_status = 'pending_verification'
  for update;

  if not found then
    raise exception 'example_not_eligible_for_review';
  end if;

  v_home := v_example.payload #>> '{fixture_context,home_team}';
  v_away := v_example.payload #>> '{fixture_context,away_team}';
  v_kickoff := nullif(v_example.payload #>> '{fixture_context,kickoff_utc}', '')::timestamptz;
  v_competition_key := split_part(coalesce(v_example.fixture_key, ''), ':', 2);

  if v_home is null or v_away is null or v_kickoff is null or v_competition_key = '' then
    raise exception 'fixture_context_incomplete';
  end if;

  if v_competition_key not in (
    'psl','epl','championship','laliga','ucl','uecl',
    'bundesliga','seriea','ligue1','caf-cc'
  ) then
    raise exception 'fixture_outside_launch_competition_scope';
  end if;

  -- team_results is populated only from accepted PFIE historical/result decisions.
  -- Require two distinct canonical publisher identities, not two hostnames/subdomains.
  v_match_date := (v_kickoff at time zone 'Africa/Johannesburg')::date;
  select
    tr.home_score::integer,
    tr.away_score::integer,
    array_agg(distinct private.pfie_publisher_key(d.domain)
      order by private.pfie_publisher_key(d.domain))
  into v_home_score, v_away_score, v_publishers
  from public.team_results tr
  cross join lateral unnest(coalesce(tr.source_domains, array[]::text[])) as d(domain)
  where tr.competition_key = v_competition_key
    and tr.match_date = v_match_date
    and tr.home_score is not null
    and tr.away_score is not null
    and lower(trim(tr.home)) = lower(trim(v_home))
    and lower(trim(tr.away)) = lower(trim(v_away))
    and private.pfie_publisher_key(d.domain) is not null
  group by tr.id, tr.home_score, tr.away_score
  having count(distinct private.pfie_publisher_key(d.domain)) >= 2
  limit 1;

  if not found or coalesce(cardinality(v_publishers), 0) < 2 then
    raise exception 'two_independent_canonical_publishers_required';
  end if;

  update public.pfie_learning_examples
  set label = jsonb_build_object(
        'home_score', v_home_score,
        'away_score', v_away_score,
        'result', case
          when v_home_score > v_away_score then 'home'
          when v_home_score < v_away_score then 'away'
          else 'draw'
        end,
        'verified_source_count', cardinality(v_publishers),
        'verified_publishers', to_jsonb(v_publishers),
        'ground_truth_source', 'team_results_corroborated_archive',
        'match_date', v_match_date
      ),
      label_status = 'verified',
      training_status = 'approved',
      reviewed_at = now(),
      reviewed_by = p_admin_id
  where id = p_example_id;

  return true;
end;
$function$;

-- Behavioural training contains only real, consented first-party member activity.
create or replace view public.pfie_training_dataset as
select id, task_type, source_kind, fixture_key, payload, label, provenance, created_at, reviewed_at
from public.pfie_learning_examples
where source_kind = 'real_activity_event'
  and training_status = 'approved'
  and label_status = 'verified';

-- Forecast research is an evaluation corpus, not behavioural training data.
create or replace view public.pfie_evaluation_dataset as
select id, task_type, source_kind, fixture_key, payload, label, provenance, created_at, reviewed_at
from public.pfie_learning_examples
where source_kind = 'synthetic_research'
  and task_type = 'forecast_evaluation'
  and training_status = 'approved'
  and label_status = 'verified';

-- Synthetic sessions remain a separate route/flow QA corpus.
create or replace view public.pfie_qa_dataset as
select id, task_type, source_kind, fixture_key, payload, label, provenance,
       training_status, label_status, created_at, reviewed_at
from public.pfie_learning_examples
where source_kind = 'synthetic_session';

revoke all on public.pfie_training_dataset from public, anon, authenticated;
revoke all on public.pfie_evaluation_dataset from public, anon, authenticated;
revoke all on public.pfie_qa_dataset from public, anon, authenticated;
grant select on public.pfie_training_dataset to service_role;
grant select on public.pfie_evaluation_dataset to service_role;
grant select on public.pfie_qa_dataset to service_role;

-- Guard the canonical identity rules with the same alias/subdomain regressions as the TS helper.
do $$
begin
  if private.pfie_publisher_key('www.espn.com') <> 'espn'
     or private.pfie_publisher_key('site.api.espn.com') <> 'espn'
     or private.pfie_publisher_key('www.bbc.co.uk') <> 'bbc'
     or private.pfie_publisher_key('www.skysports.com') <> 'sky'
     or private.pfie_publisher_key('www.sky.com') <> 'sky'
     or private.pfie_publisher_key('sports.betmgm.com') <> 'betmgm.com'
     or private.pfie_publisher_key('www.soccerladuma.co.za') <> 'soccerladuma.co.za' then
    raise exception 'pfie_publisher_identity_regression';
  end if;

  if exists (select 1 from public.pfie_training_dataset where source_kind <> 'real_activity_event')
     or exists (select 1 from public.pfie_evaluation_dataset where source_kind <> 'synthetic_research')
     or exists (select 1 from public.pfie_qa_dataset where source_kind <> 'synthetic_session') then
    raise exception 'pfie_learning_corpus_separation_regression';
  end if;
end;
$$;
