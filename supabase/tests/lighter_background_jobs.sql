-- Local throwaway database only: run this file on an empty database, with the migration's path as :migration.
--   psql -v migration=supabase/migrations/20261226051000_lighter_background_jobs.sql -f supabase/tests/lighter_background_jobs.sql
-- Passes when it ends with LIGHTER_BACKGROUND_JOBS_TESTS_PASSED.
\set ON_ERROR_STOP on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if; end loop; end $$;
create schema private; create schema cron;
create table public.live_score_settings(id boolean primary key default true, enabled boolean);
insert into live_score_settings values(true,true);
create table fixtures(id uuid primary key default gen_random_uuid(), sport text default 'soccer', competition text, home text, away text, kickoff_at timestamptz, status text default 'scheduled', home_score int, away_score int);
create table live_scores(fixture_id uuid, fetched_at timestamptz);
create table admin_notifications(kind text, done_at timestamptz);
create table duels(id uuid default gen_random_uuid(), fixture_id uuid, status text);
create table predictions(id uuid default gen_random_uuid(), fixture_id uuid, settled boolean default false);
create function pending_settlements() returns setof uuid language sql stable as $$select p.id from predictions p join fixtures f on f.id=p.fixture_id where not p.settled and f.status in('finished','abandoned','cancelled','postponed')$$;
create function duels_to_settle() returns setof uuid language sql stable as $$select d.id from duels d join fixtures f on f.id=d.fixture_id where d.status='active' and f.status in('finished','postponed','abandoned','cancelled')$$;
create function pending_settlement_result_fixtures() returns setof uuid language sql stable as $$select f.id from fixtures f where f.status in('scheduled','live') and f.kickoff_at<=now()-interval '105 minutes' and f.kickoff_at>=now()-interval '24 hours' and exists(select 1 from predictions p where p.fixture_id=f.id and not settled)$$;
create table practice_seasons(id uuid primary key default gen_random_uuid(), status text, full_time_seconds int);
create table practice_fixtures(id uuid primary key default gen_random_uuid(), season_id uuid, status text, kickoff_at timestamptz);
create table practice_predictions(fixture_id uuid, result text);
create table notification_channel_deliveries(channel text,status text,scheduled_at timestamptz,claimed_at timestamptz);
create table puntpicks_runs(status text, updated_at timestamptz);
create table api_call_events(id bigserial, provider text, feature text, claimed_at timestamptz default now(), estimated_cost_usd numeric);
create table calls(path text, t int); 
create function invoke_cron(p text, t int) returns void language sql as $$insert into calls values(p,t)$$;
create table cron.job(jobid serial, jobname text, command text, schedule text default '* * * * *');
insert into cron.job(jobname,command) select unnest(array['live-scores','settle','practice-tick','personalized-push-delivery','puntpicks-worker','settlement-feed-finals','other']),'old';
create function cron.alter_job(job_id bigint, schedule text default null, command text default null, database text default null, username text default null, active boolean default null) returns void language sql as $$update cron.job j set command=coalesce($3,j.command) where j.jobid=$1$$;
create table pfie_observations(id bigserial, competition text, match_date date, home text, away text, home_score int, away_score int, domain text, accepted boolean, created_at timestamptz default now());
create table team_results(id uuid default gen_random_uuid(), competition_key text, competition text, match_date date, home text, away text, home_score int, away_score int, source_domains text[], updated_at timestamptz, created_at timestamptz default now());
create table admin_actions(admin_id uuid, action text, target text, detail jsonb);
create function private.pfie_team_match_key(t text) returns text language sql immutable as $$select lower(regexp_replace(t,' fc$','','i'))$$;
create function private.pfie_publisher_key(t text) returns text language sql immutable as $$select regexp_replace(t,'^www\.','')$$;
create table platform_implementation_tasks(title text, description text, category text, status text, priority text, progress int, sort_order int);
\i :migration
create or replace function ok(b boolean, m text) returns void language plpgsql as $$begin if b is distinct from true then raise exception 'FAIL %',m; end if; raise notice 'ok %',m; end$$;
-- pick a "quiet" minute: now shifted so minute%30>1 and slot%7<>0
create or replace function q() returns timestamptz language sql as $$select t from generate_series(now()-interval '4 min',now()+interval '10 min',interval '1 min') t where extract(minute from t)::int%30>1 and floor(extract(epoch from t)/300)::bigint%7<>0 order by abs(extract(epoch from t-now())) limit 1$$;
insert into practice_seasons(status,full_time_seconds) values('active',600);
insert into practice_fixtures(season_id,status,kickoff_at) select id,'scheduled',now()+interval '1 hour' from practice_seasons;
select ok(not private.cron_has_work(j,q()),'idle '||j) from unnest(array['live-scores','settle','practice-tick','personalized-push','puntpicks-worker','settlement-feed-finals']) j;
select ok(private.cron_has_work('live-scores',date_trunc('hour',now())),'net'), ok(private.cron_has_work('zzz',q()),'unknown runs');
begin; insert into fixtures(kickoff_at) values(q()+interval '15 min'); select ok(private.cron_has_work('live-scores',q()),'ko soon'); update live_score_settings set enabled=false; select ok(not private.cron_has_work('live-scores',q()),'off'); rollback;
begin; insert into fixtures(kickoff_at,status) values(q()-interval '100 min','finished'); select ok(not private.cron_has_work('live-scores',q()),'finished'); insert into live_scores values(gen_random_uuid(),q()-interval '2 min'); select ok(private.cron_has_work('live-scores',q()),'fresh score'); rollback;
begin; insert into admin_notifications values('live_scores_stale',null); select ok(private.cron_has_work('live-scores',q()),'alert'); rollback;
begin; insert into fixtures(id,kickoff_at,status) values('00000000-0000-0000-0000-000000000001',q()-interval '2 hours','finished'); insert into predictions(fixture_id) values('00000000-0000-0000-0000-000000000001'); select ok(private.cron_has_work('settle',q()),'pick to settle'); update predictions set settled=true; select ok(not private.cron_has_work('settle',q()),'settled'); insert into duels(fixture_id,status) values('00000000-0000-0000-0000-000000000001','pending'); select ok(private.cron_has_work('settle',q()),'duel expiry'); update duels set status='active'; select ok(private.cron_has_work('settle',q()),'duel settle'); rollback;
begin; insert into fixtures(id,kickoff_at) values('00000000-0000-0000-0000-000000000001',now()-interval '2 hours'); insert into predictions(fixture_id) values('00000000-0000-0000-0000-000000000001'); select ok(private.cron_has_work('settlement-feed-finals',q()),'result due'); rollback;
begin; insert into practice_fixtures(season_id,status,kickoff_at) select id,'scheduled',q()-interval '601 sec' from practice_seasons; select ok(private.cron_has_work('practice-tick',q()),'practice ft'); rollback;
begin; update practice_fixtures set status='finished'; select ok(private.cron_has_work('practice-tick',q()),'season over'); rollback;
begin; insert into notification_channel_deliveries values('push','queued',q()-interval '1 s',null); select ok(private.cron_has_work('personalized-push',q()),'push'); update notification_channel_deliveries set channel='email'; select ok(not private.cron_has_work('personalized-push',q()),'email ignored'); rollback;
begin; insert into puntpicks_runs values('queued',now()); select ok(private.cron_has_work('puntpicks-worker',q()),'pp'); update puntpicks_runs set status='drafting'; select ok(not private.cron_has_work('puntpicks-worker',q()),'pp drafting'); rollback;
begin; drop table puntpicks_runs; select ok(private.cron_has_work('puntpicks-worker',q()),'error runs'); rollback;
select ok((select count(*) from cron.job where command like 'select private.invoke_cron_if_work(%')=6,'six jobs changed'), ok((select command from cron.job where jobname='other')='old','others untouched');
-- ingest
insert into fixtures(competition,home,away,kickoff_at,status,home_score,away_score) values('Premier League','Arsenal FC','Leeds','2026-12-20 15:00Z','finished',2,1);
insert into pfie_observations(competition,match_date,home,away,home_score,away_score,domain,accepted) select 'epl','2026-12-20','Arsenal','Leeds FC',2,1,d,true from unnest(array['espn.com','www.espn.com','bbc.com']) d, generate_series(1,50);
select ok(ingest_verified_pfie_observations_to_team_results('epl')=1,'ingest'); select ok((select count(*) from admin_actions)=1,'audit 1');
select ok(ingest_verified_pfie_observations_to_team_results('epl')=1,'again'); select ok((select count(*) from admin_actions)=1,'no audit when unchanged');
insert into pfie_observations(competition,match_date,home,away,home_score,away_score,domain,accepted) values('epl','2026-12-20','Arsenal','Leeds FC',2,1,'sky.com',true);
select ingest_verified_pfie_observations_to_team_results('epl'); select ok((select count(*) from admin_actions)=2,'audit on new source'), ok((select cardinality(source_domains) from team_results)=4,'domains');
update team_results set home_score=0, updated_at=now()-interval '1 day'; select ingest_verified_pfie_observations_to_team_results('epl','2026-12-20'); select ok((select home_score from team_results)=2,'corrected'), ok((select (detail->>'score_corrections')::int from admin_actions offset 2)=1,'audit corr');
\echo LIGHTER_BACKGROUND_JOBS_TESTS_PASSED
